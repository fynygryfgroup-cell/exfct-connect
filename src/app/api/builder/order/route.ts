import { NextResponse } from "next/server";
import { sameOriginJson } from "@/lib/accounts/http";
import { putSealedObject, readR2AgreementsEnv } from "@/lib/agreements-r2";
import { BUILDER, BUILDER_INSTRUMENT, builderOrderForm, builderPlanCode, builderSignedCopy, type BuilderInterval } from "@/lib/builder";
import { recordFunnelEvent } from "@/lib/funnel";
import { PRICING_SCHEDULE_VERSION } from "@/lib/legal";
import { markClickwrapExecuted, insertDeal } from "@/lib/onboarding-store";
import { sendPortalEvent } from "@/lib/portal-events";
import { ensureEngagementForDeal, insertExecutedAgreement } from "@/lib/portal-store";
import { sha256Text } from "@/lib/registry-orders";
import { getStripeClient } from "@/lib/stripe";
import { subscriptionCheckout } from "@/lib/stripe-billing";
import { getStripeEntity } from "@/lib/stripe-entities";
import { tenantDomainFromEmail } from "@/lib/tenant-domain";

export const runtime = "edge";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
/** One line each, so signer text cannot add lines to the sealed signature record. */
const str = (v: unknown, max = 120): string => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");

/**
 * AGREE AND PAY for Builder: seals the clickwrap Order Form + MSA, opens the deal
 * and its portal organization, then sends the buyer to Stripe Checkout. Payment
 * (checkout.session.completed) moves the deal to provisioning.
 */
export async function POST(request: Request): Promise<Response> {
  if (!sameOriginJson(request)) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const company = str(body?.company);
  const signerName = str(body?.signerName);
  const signerTitle = str(body?.signerTitle);
  const email = str(body?.email, 254).toLowerCase();
  const interval = (body?.interval === "yearly" ? "yearly" : "monthly") as BuilderInterval;
  if (!company || !signerName || !signerTitle || !EMAIL.test(email) || body?.accept !== true) {
    return NextResponse.json({ error: "validation_failed" }, { status: 400 });
  }
  const domain = tenantDomainFromEmail(email);
  if (!domain) return NextResponse.json({ error: "corporate_email_required" }, { status: 400 });

  const stripe = getStripeClient();
  const entity = getStripeEntity("rtfct");
  const r2 = readR2AgreementsEnv();
  if (!stripe || !entity || !r2) return NextResponse.json({ error: "not_configured" }, { status: 503 });
  const planCode = builderPlanCode(interval);
  const price = (await stripe.prices.list({ lookup_keys: [planCode], active: true, limit: 1 })).data[0];
  if (!price?.unit_amount || !price.recurring) return NextResponse.json({ error: "plan_not_billable" }, { status: 503 });

  const origin = new URL(request.url).origin;
  const dealId = crypto.randomUUID();
  const signedAt = new Date().toISOString();
  const orderForm = builderOrderForm({ company, interval, amountCents: price.unit_amount, orderId: dealId, date: signedAt.slice(0, 10) });
  const copy = builderSignedCopy(orderForm, `${origin}/legal/msa`, {
    signerName,
    signerTitle,
    email,
    signedAt,
    ip: request.headers.get("cf-connecting-ip") ?? "unknown",
    userAgent: (request.headers.get("user-agent") ?? "unknown").slice(0, 400),
  }, dealId);
  const bytes = new TextEncoder().encode(copy);
  const sha256 = await sha256Text(copy);
  const r2Key = `executed-agreements/${dealId}/${sha256}.md`;
  await putSealedObject(r2, r2Key, bytes, sha256, "text/markdown; charset=utf-8");

  await insertDeal({
    id: dealId,
    planCode,
    planName: `${BUILDER.name} — ${interval === "yearly" ? "Yearly" : "Monthly"}`,
    amountCents: price.unit_amount,
    interval,
    connectTierId: "foundation",
    whiteLabel: false,
    company,
    contactName: signerName,
    contactEmail: email,
    leadJson: JSON.stringify({ source: "builder", signerTitle }),
    optionsJson: JSON.stringify({ selfServe: true }),
  });
  const { clientOrgId, engagementId } = await ensureEngagementForDeal({ dealId, company, domain, signerEmail: email, planCode });
  const agreement = {
    instrument: BUILDER_INSTRUMENT,
    schedules: [] as string[],
    pricingScheduleVersion: PRICING_SCHEDULE_VERSION,
    envelopeId: `clickwrap-${dealId}`,
    fileId: null,
    r2Key,
    sha256,
    byteSize: bytes.byteLength,
    executedAt: signedAt,
  };
  await insertExecutedAgreement({
    dealId,
    engagementId,
    clientOrgId,
    instrument: agreement.instrument,
    schedules: agreement.schedules,
    pricingScheduleVersion: agreement.pricingScheduleVersion,
    libresignEnvelopeId: agreement.envelopeId,
    libresignFileId: null,
    r2Key,
    sha256,
    byteSize: agreement.byteSize,
    signerName,
    signerEmail: email,
    executedAt: signedAt,
  });
  const portal = await sendPortalEvent("deal.signed", { dealId, company, domain, planCode, signerName, signerEmail: email, agreement });
  if (!portal.ok) return NextResponse.json({ error: "portal_unavailable_retry" }, { status: 502 });
  await markClickwrapExecuted(dealId);
  await recordFunnelEvent({ dealId, kind: "clickwrap_executed", planCode, company, contactEmail: email, amountCents: price.unit_amount, detail: { sha256 } });

  const checkout = await subscriptionCheckout({
    entity,
    lookupKey: planCode,
    email,
    origin,
    clientReferenceId: dealId,
    metadata: { deal_id: dealId, plan_code: planCode },
    successUrl: `${origin}/builder/welcome?deal=${dealId}`,
    cancelUrl: `${origin}/builder?cancelled=1`,
  });
  if (!checkout.ok) return NextResponse.json({ error: checkout.error }, { status: checkout.status });
  return NextResponse.json({ url: checkout.url });
}
