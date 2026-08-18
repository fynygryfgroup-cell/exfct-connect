import { NextResponse } from "next/server";
import { hmacSha256Hex } from "@/lib/edge-crypto";
import { getSignatureStatus, libreSignConfig } from "@/lib/libresign";
import { createLagoSubscription } from "@/lib/lago";
import {
  getDeal,
  markInvoiceCreated,
  markProvisioned,
  markSignatureComplete,
  setDealError,
  type OnboardingDeal,
} from "@/lib/onboarding-store";
import { getRtfctConnectTier, RTFCT_CONNECT_ENTITY } from "@/lib/rtfct-connect-tiers";

export const runtime = "edge";

function bearerOk(request: Request): boolean {
  const expected = process.env.BEARER_TOKEN?.trim();
  if (!expected) return false;
  const header = request.headers.get("authorization") ?? "";
  const provided = header.startsWith("Bearer ") ? header.slice(7).trim() : "";
  if (provided.length !== expected.length) return false;
  let diff = 0;
  for (let i = 0; i < expected.length; i++) diff |= provided.charCodeAt(i) ^ expected.charCodeAt(i);
  return diff === 0;
}

/**
 * The provisioner keys a tenant off a domain; the funnel never asks the customer
 * for one, so the corporate email's domain is the tenant identity.
 */
function tenantDomainFromEmail(email: string): string | null {
  const domain = email.split("@")[1]?.trim().toLowerCase() ?? "";
  const valid = /^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?(\.[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?)+$/.test(domain);
  return valid ? domain : null;
}

/** Signature is the gate: Lago is only ever called from this transition. */
async function advanceToInvoice(deal: OnboardingDeal): Promise<void> {
  const lago = await createLagoSubscription(deal.planCode, {
    externalId: deal.id,
    name: `${deal.company} (${deal.contactName})`,
    email: deal.contactEmail,
  });
  if (!lago.configured) {
    await setDealError(deal.id, "lago_not_configured");
    return;
  }
  if (!lago.ok || !lago.customerId || !lago.subscriptionId) {
    await setDealError(deal.id, `lago:${lago.error ?? "unknown"}`);
    return;
  }
  await markInvoiceCreated(deal.id, lago.customerId, lago.subscriptionId);
}

/** Provisioning runs only after billing exists. Retries are safe: the */
/** provisioner derives deterministic tenant ids from the same payload. */
async function advanceToProvisioned(deal: OnboardingDeal): Promise<void> {
  const webhookUrl = process.env.ATLAS1_PROVISION_WEBHOOK_URL?.trim();
  const secret = process.env.ATLAS1_PROVISION_WEBHOOK_SECRET?.trim();
  if (!webhookUrl) {
    await setDealError(deal.id, "provisioner_not_configured");
    return;
  }
  const domain = tenantDomainFromEmail(deal.contactEmail);
  if (!domain) {
    await setDealError(deal.id, "unresolvable_tenant_domain");
    return;
  }
  const tier = getRtfctConnectTier(deal.connectTierId);
  if (!tier) {
    await setDealError(deal.id, "invalid_tier");
    return;
  }

  const payload = {
    entity: RTFCT_CONNECT_ENTITY,
    checkout_id: deal.id,
    tier: { id: tier.id, name: tier.name, price_label: tier.priceLabel, interval: tier.interval },
    commercial: {
      plan_code: deal.planCode,
      amount_cents: deal.amountCents,
      interval: deal.interval,
      white_label: deal.whiteLabel,
      lago_customer_id: deal.lagoCustomerId,
      lago_subscription_id: deal.lagoSubscriptionId,
    },
    admin: { name: deal.contactName, email: deal.contactEmail, company: deal.company },
    legal: { signer_name: deal.contactName, executed_at: deal.updatedAt, instrument: "MSA_V2_6_PLUS_ORDER_FORM" },
    connect: { domain, policy: {} },
  };

  const serialized = JSON.stringify(payload);
  let status = 0;
  let responseText = "";
  try {
    const response = await fetch(webhookUrl, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-rtfct-entity": RTFCT_CONNECT_ENTITY,
        ...(secret ? { "x-rtfct-signature": `sha256=${await hmacSha256Hex(secret, serialized)}` } : {}),
      },
      body: serialized,
    });
    status = response.status;
    responseText = (await response.text()).slice(0, 4000);
  } catch (err) {
    await setDealError(deal.id, `provisioner:${err instanceof Error ? err.message : "network"}`);
    return;
  }

  if (status < 200 || status >= 300) {
    await setDealError(deal.id, `provisioner:${status}`);
    return;
  }
  await markProvisioned(deal.id, status, responseText);
}

/**
 * Drives the deal forward by at most one stage per call, so the caller sees a
 * truthful state and a failed stage is retried on the next poll rather than
 * skipped. Every transition is guarded on the expected prior state in SQL.
 */
async function advance(deal: OnboardingDeal): Promise<void> {
  if (deal.state === "signature_pending") {
    const cfg = libreSignConfig();
    if (!cfg || deal.libresignFileId === null) return;
    const status = await getSignatureStatus(cfg, deal.libresignFileId);
    if (status.signed) await markSignatureComplete(deal.id);
    return;
  }
  if (deal.state === "signature_complete") {
    await advanceToInvoice(deal);
    return;
  }
  if (deal.state === "invoice_created") {
    await advanceToProvisioned(deal);
  }
}

export async function GET(request: Request): Promise<Response> {
  if (!bearerOk(request)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const dealId = new URL(request.url).searchParams.get("dealId")?.trim() ?? "";
  if (!dealId) return NextResponse.json({ error: "missing_deal_id" }, { status: 400 });

  const deal = await getDeal(dealId);
  if (!deal) return NextResponse.json({ error: "not_found" }, { status: 404 });

  await advance(deal);
  const current = (await getDeal(dealId)) ?? deal;

  return NextResponse.json({
    ok: true,
    dealId: current.id,
    state: current.state,
    planCode: current.planCode,
    planName: current.planName,
    company: current.company,
    contactEmail: current.contactEmail,
    invoiced: Boolean(current.lagoSubscriptionId),
    provisioned: current.state === "provisioned",
    error: current.error,
    updatedAt: current.updatedAt,
  });
}
