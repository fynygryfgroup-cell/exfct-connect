import { hmacSha256Hex } from "@/lib/edge-crypto";
import { recordFunnelEvent } from "@/lib/funnel";
import { resolveOnboardingPlan } from "@/lib/onboarding-plans";
import { getSignatureStatus, libreSignConfig } from "@/lib/libresign";
import { createLagoSubscription } from "@/lib/lago";
import {
  claimTokenHash,
  ensureTenant,
  newClaimToken,
  tenantIdForDeal,
} from "@/lib/interceptor-tenant";
import { notifyAccessReady, notifyInvoiceCreated } from "@/lib/notify";
import {
  markInvoiceCreated,
  markProvisioned,
  markSignatureComplete,
  setAccessClaim,
  setInterceptorTenant,
  setDealError,
  type OnboardingDeal,
  type OnboardingState,
} from "@/lib/onboarding-store";
import { getRtfctConnectTier, RTFCT_CONNECT_ENTITY } from "@/lib/rtfct-connect-tiers";
import { orgByDomain, setOrgTenant } from "@/lib/accounts/store";
import { tenantDomainFromEmail } from "@/lib/tenant-domain";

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
    name: deal.company,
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
  if (deal.tribunal) {
    const addon = await createLagoSubscription(deal.tribunal, {
      externalId: deal.id,
      name: deal.company,
      email: deal.contactEmail,
    });
    if (!addon.configured || !addon.ok) {
      const why = addon.configured ? (addon.error ?? "unknown") : "not_configured";
      await recordStageError(deal, `lago-tribunal:${why}`, "signature_complete");
      return;
    }
  }
  await markInvoiceCreated(deal.id, lago.customerId, lago.subscriptionId);
  await notifyInvoiceCreated({
    dealId: deal.id,
    company: deal.company,
    planCode: deal.planCode,
    planName: deal.planName,
    amountCents: deal.amountCents + deal.tribunalCents,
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

  // Only Clearance plans and TRIBUNAL (add-on or included) get an Interceptor tenant. Idempotent,
  // so it runs before the vault call and is safe to repeat on every retry.
  let tenantId: string | null = null;
  const plan = resolveOnboardingPlan(deal.planCode);
  const tribunal = Boolean(deal.tribunal) || Boolean(plan?.tribunalIncluded);
  if (plan?.interceptor || tribunal) {
    const tenant = await ensureTenant(
      await tenantIdForDeal(deal.id, deal.company),
      deal.company,
      undefined,
      tribunal,
    );
    if (!tenant.ok) {
      await recordStageError(deal, tenant.error, ...PROVISION_STATES);
      return;
    }
    tenantId = tenant.tenantId;
    if (deal.interceptorTenantId !== tenantId) await setInterceptorTenant(deal.id, tenantId);
    const org = await orgByDomain(domain);
    if (org && !org.interceptorTenantId) await setOrgTenant(org.id, tenantId);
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
      addons: deal.tribunal ? [{ plan_code: deal.tribunal, amount_cents: deal.tribunalCents }] : [],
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
  if (tenantId) await sendAccessLink(deal, tenantId);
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

const ACCESS_LINK_DAYS = 14;

/** Emails a one-time link; only its hash is stored, and the key itself is issued when the link is opened. */
export async function sendAccessLink(deal: OnboardingDeal, tenantId: string): Promise<boolean> {
  const base = process.env.CONNECT_BASE_URL?.trim().replace(/\/+$/, "") || "https://connect.rtfct.net";
  const token = newClaimToken();
  const expiresAt = new Date(Date.now() + ACCESS_LINK_DAYS * 86400000).toISOString();
  await setAccessClaim(deal.id, await claimTokenHash(token), expiresAt);
  return notifyAccessReady({
    dealId: deal.id,
    company: deal.company,
    contactName: deal.contactName,
    contactEmail: deal.contactEmail,
    planCode: deal.planCode,
    amountCents: deal.amountCents,
    tenantId,
    accessUrl: `${base}/access#t=${token}`,
    expiresAt,
  });
}

/**
 * Drives the deal forward by at most one stage per call, so the caller sees a
 * truthful state and a failed stage is retried on the next poll rather than
 * skipped. Every transition is guarded on the expected prior state in SQL.
 */
export async function advance(deal: OnboardingDeal): Promise<void> {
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
