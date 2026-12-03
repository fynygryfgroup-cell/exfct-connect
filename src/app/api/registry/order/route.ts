import { NextResponse } from "next/server";
import { sameOriginJson } from "@/lib/accounts/http";
import { putSealedObject, readR2AgreementsEnv } from "@/lib/agreements-r2";
import { newClaimToken, claimTokenHash } from "@/lib/interceptor-tenant";
import { subscriptionCheckout } from "@/lib/stripe-billing";
import { getStripeEntity } from "@/lib/stripe-entities";
import { tenantDomainFromEmail } from "@/lib/tenant-domain";
import { mercuryConfigured } from "@/lib/mercury";
import { startEnterpriseBilling } from "@/lib/registry-billing";
import { CADENCES, enterpriseOrderForm, isoDay, type Cadence } from "@/lib/registry-enterprise";
import {
  CLAIM_COOKIE,
  fetchMsa,
  insertRegistryOrder,
  BUSINESS_LOOKUP_KEY,
  REGISTRY_ENTITY,
  REGISTRY_PLANS,
  setRegistrySession,
  sha256Text,
  signedCopy,
  type RegistryOrder,
  type RegistryPlan,
} from "@/lib/registry-orders";

export const runtime = "edge";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
/** One line each, so signer text cannot add lines to the sealed signature record. */
const str = (v: unknown, max = 200): string => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");

/**
 * AGREE AND PAY: records the clickwrap signature against the exact MSA bytes, files the
 * signed copy in R2, then opens Stripe Checkout. Nothing is charged until Stripe confirms.
 * Standard Enterprise signs the MSA and its Order Form instead, and Mercury emails the
 * first invoice (AGREE AND REQUEST INVOICE); the key opens once that invoice is paid.
 */
export async function POST(request: Request): Promise<Response> {
  if (!sameOriginJson(request)) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  const plan = str(body.plan) as RegistryPlan;
  const company = str(body.company);
  const signerName = str(body.signerName);
  const signerTitle = str(body.signerTitle);
  const email = str(body.email).toLowerCase();
  const cadence = str(body.cadence) as Cadence;
  const enterprise = plan === "enterprise";
  if (enterprise && !CADENCES.includes(cadence)) return NextResponse.json({ error: "validation_failed" }, { status: 400 });
  if (!(plan in REGISTRY_PLANS) || !company || !signerName || !signerTitle || !EMAIL.test(email) || body.accept !== true) {
    return NextResponse.json({ error: "validation_failed" }, { status: 400 });
  }
  const domain = tenantDomainFromEmail(email);
  if (!domain) return NextResponse.json({ error: "corporate_email_required" }, { status: 400 });
  const msa = await fetchMsa();
  if (!msa) return NextResponse.json({ error: "msa_unavailable" }, { status: 503 });
  if (body.msaSha256 !== msa.sha256) return NextResponse.json({ error: "msa_changed_reload" }, { status: 409 });
  const r2 = readR2AgreementsEnv();
  const entity = getStripeEntity(REGISTRY_ENTITY);
  if (!r2 || (enterprise ? !mercuryConfigured() : !entity)) return NextResponse.json({ error: "not_configured" }, { status: 503 });

  const id = `rr-${crypto.randomUUID()}`;
  const signature = {
    signerName,
    signerTitle,
    company,
    email,
    signedAt: new Date().toISOString(),
    ip: request.headers.get("cf-connecting-ip") ?? "unknown",
    userAgent: (request.headers.get("user-agent") ?? "unknown").slice(0, 400),
    msaVersion: msa.version,
    msaSha256: msa.sha256,
  };
  const termStart = isoDay();
  const orderForm = enterprise ? enterpriseOrderForm({ company, cadence, termStart }) : undefined;
  const copy = signedCopy(msa.text, signature, id, orderForm);
  const signedSha256 = await sha256Text(copy);
  const r2Key = `executed-agreements/${id}/${signedSha256}.md`;
  await putSealedObject(r2, r2Key, new TextEncoder().encode(copy), signedSha256, "text/markdown; charset=utf-8");
  const token = newClaimToken();
  const order: RegistryOrder & { ip: string; userAgent: string } = {
    id,
    plan,
    domain,
    signedSha256,
    r2Key,
    state: "signed",
    paymentRef: null,
    paidAt: null,
    claimHash: await claimTokenHash(token),
    claimedAt: null,
    keyId: null,
    ...signature,
  };
  await insertRegistryOrder(order);
  const origin = new URL(request.url).origin;
  if (enterprise) {
    // A failed send stays pending and the billing run retries it, so the signature is never lost.
    // The order is committed: answer with its claim even if this step throws, so a retry can't open a second order.
    const started = await startEnterpriseBilling(order, cadence, termStart).catch((err: unknown) => ({ sent: false, error: err instanceof Error ? err.message : "failed" }));
    if (!started.sent) console.error("registry_enterprise_invoice_pending", id, started.error);
    const res = NextResponse.json({ url: `${origin}/registry/welcome?order=${id}` });
    res.cookies.set(`${CLAIM_COOKIE}-${id}`, token, { httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge: 90 * 86400 });
    return res;
  }
  if (!entity) return NextResponse.json({ error: "not_configured" }, { status: 503 });
  const checkout = await subscriptionCheckout({
    entity,
    lookupKey: BUSINESS_LOOKUP_KEY,
    email,
    origin,
    clientReferenceId: id,
    metadata: { registry_order_id: id, product_line: "regulation-registry" },
    successUrl: `${origin}/registry/welcome?order=${id}`,
    cancelUrl: `${origin}/registry?cancelled=1`,
  });
  if (!checkout.ok) return NextResponse.json({ error: checkout.error }, { status: checkout.status });
  await setRegistrySession(id, checkout.sessionId);
  const res = NextResponse.json({ url: checkout.url });
  res.cookies.set(`${CLAIM_COOKIE}-${id}`, token, { httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge: 14 * 86400 });
  return res;
}
