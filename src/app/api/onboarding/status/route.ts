import { NextResponse } from "next/server";
import { bearerOk } from "@/lib/auth";
import { hmacSha256Hex } from "@/lib/edge-crypto";
import { recordFunnelEvent } from "@/lib/funnel";
import { getSignatureStatus, libreSignConfig, signerUrl } from "@/lib/libresign";
import { createLagoSubscription } from "@/lib/lago";
import { notifyInvoiceCreated } from "@/lib/notify";
import {
  getDeal,
  markInvoiceCreated,
  markProvisioned,
  markSignatureComplete,
  setDealError,
  type OnboardingDeal,
  type OnboardingState,
} from "@/lib/onboarding-store";
import { getRtfctConnectTier, RTFCT_CONNECT_ENTITY } from "@/lib/rtfct-connect-tiers";
import { tenantDomainFromEmail } from "@/lib/tenant-domain";

export const runtime = "edge";

async function recordStageError(
  deal: OnboardingDeal,
  reason: string,
  expectedState: OnboardingState,
  alsoExpected?: OnboardingState,
): Promise<void> {
  await setDealError(deal.id, reason, expectedState, alsoExpected);
  await recordFunnelEvent({
    dealId: deal.id,
    kind: "stage_error",
    planCode: deal.planCode,
    company: deal.company,
    contactEmail: deal.contactEmail,
    amountCents: deal.amountCents,
    detail: { reason },
  });
}

/** Signature is the gate: Lago is only ever called from this transition. */
async function advanceToInvoice(deal: OnboardingDeal): Promise<void> {
  const lago = await createLagoSubscription(deal.planCode, {
    externalId: deal.id,
    name: `${deal.company} (${deal.contactName})`,
    email: deal.contactEmail,
  });
  if (!lago.configured) {
    await recordStageError(deal, "lago_not_configured", "signature_complete");
    return;
  }
  if (!lago.ok || !lago.customerId || !lago.subscriptionId) {
    await recordStageError(deal, `lago:${lago.error ?? "unknown"}`, "signature_complete");
    return;
  }
  await markInvoiceCreated(deal.id, lago.customerId, lago.subscriptionId);
  await notifyInvoiceCreated({
    dealId: deal.id,
    company: deal.company,
    planCode: deal.planCode,
    planName: deal.planName,
    amountCents: deal.amountCents,
    contactEmail: deal.contactEmail,
  });
  await recordFunnelEvent({
    dealId: deal.id,
    kind: "invoice_created",
    planCode: deal.planCode,
    company: deal.company,
    contactEmail: deal.contactEmail,
    amountCents: deal.amountCents,
  });
}

const PROVISION_STATES: [OnboardingState, OnboardingState] = [
  "invoice_created",
  "provisioning_pending",
];

/** Provisioning runs only after billing exists. Retries are safe: the */
/** provisioner derives deterministic tenant ids from the same payload. */
async function advanceToProvisioned(deal: OnboardingDeal): Promise<void> {
  const webhookUrl = process.env.ATLAS1_PROVISION_WEBHOOK_URL?.trim();
  const secret = process.env.ATLAS1_PROVISION_WEBHOOK_SECRET?.trim();
  if (!webhookUrl) {
    await recordStageError(deal, "provisioner_not_configured", ...PROVISION_STATES);
    return;
  }
  const domain = tenantDomainFromEmail(deal.contactEmail);
  if (!domain) {
    await recordStageError(deal, "unresolvable_tenant_domain", ...PROVISION_STATES);
    return;
  }
  const tier = getRtfctConnectTier(deal.connectTierId);
  if (!tier) {
    await recordStageError(deal, "invalid_tier", ...PROVISION_STATES);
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
    await recordStageError(
      deal,
      `provisioner:${err instanceof Error ? err.message : "network"}`,
      ...PROVISION_STATES,
    );
    return;
  }

  if (status < 200 || status >= 300) {
    await recordStageError(deal, `provisioner:${status}`, ...PROVISION_STATES);
    return;
  }
  await markProvisioned(deal.id, status, responseText);
  await recordFunnelEvent({
    dealId: deal.id,
    kind: "provisioned",
    planCode: deal.planCode,
    company: deal.company,
    contactEmail: deal.contactEmail,
    amountCents: deal.amountCents,
    detail: { status },
  });
}

/**
 * Drives the deal forward by at most one stage per call, so the caller sees a
 * truthful state and a failed stage is retried on the next poll rather than
 * skipped. Every transition is guarded on the expected prior state in SQL.
 */
async function advance(deal: OnboardingDeal): Promise<void> {
  if (deal.state === "signature_pending") {
    const cfg = libreSignConfig();
    if (!cfg || !deal.libresignUuid) return;
    const status = await getSignatureStatus(cfg, deal.libresignUuid);
    if (status.signed) {
      await markSignatureComplete(deal.id);
      await recordFunnelEvent({
        dealId: deal.id,
        kind: "signature_complete",
        planCode: deal.planCode,
        company: deal.company,
        contactEmail: deal.contactEmail,
        amountCents: deal.amountCents,
      });
    }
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
  const cfg = libreSignConfig();

  return NextResponse.json({
    ok: true,
    dealId: current.id,
    state: current.state,
    signUrl:
      cfg && current.libresignSignRequestUuid && current.state === "signature_pending"
        ? signerUrl(cfg, current.libresignSignRequestUuid)
        : null,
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
