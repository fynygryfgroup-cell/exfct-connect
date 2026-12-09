import { hmacSha256Hex } from "@/lib/edge-crypto";
import { BUILDER_LIMITS, planLimits } from "@/lib/clearance-limits";
import { recordFunnelEvent } from "@/lib/funnel";
import { BUILDER } from "@/lib/builder";
import { resolveOnboardingPlan } from "@/lib/onboarding-plans";
import { backfillSignerRef, downloadSignedPacket, isPacketSigned, providerConfigured } from "@/lib/signing";
import { executedAgreementKey, putExecutedPacket, readR2AgreementsEnv } from "@/lib/agreements-r2";
import { sha256HexFromArrayBuffer } from "@/lib/edge-crypto";
import { PRICING_SCHEDULE_VERSION } from "@/lib/legal";
import {
  activateEngagement,
  closeActionItemsForDeal,
  ensureEngagementForDeal,
  executedAgreementForDeal,
  insertExecutedAgreement,
  raiseActionItem,
  setClientOrgTenant,
} from "@/lib/portal-store";
import { sendPortalEvent } from "@/lib/portal-events";
import { signPortalGrant } from "@/lib/portal-grant";
import { createDealSubscription } from "@/lib/stripe-deal-billing";
import { provisionedInfra, recordProvisionedInfra, retentionDaysFromOptions } from "@/lib/portal-infra";
import { registerVault } from "@/lib/factory";
import { seedEngagementKnowledge } from "@/lib/concierge/knowledge";
import {
  claimTokenHash,
  ensureTenant,
  newClaimToken,
  tenantIdForDeal,
} from "@/lib/interceptor-tenant";
import { notifyAccessReady, notifyInvoiceCreated } from "@/lib/notify";
import {
  getDeal,
  markLibresignExecuted,
  markPaymentCaptured,
  markProvisioned,
  markProvisioningPending,
  setAccessClaim,
  setStripeSubscription,
  type PaymentMethod,
  setInterceptorTenant,
  setSignRequestUuid,
  setDealError,
  type OnboardingDeal,
  type OnboardingState,
} from "@/lib/onboarding-store";
import { getRtfctConnectTier, RTFCT_CONNECT_ENTITY } from "@/lib/rtfct-connect-tiers";
import { orgByDomain, setOrgTenant } from "@/lib/accounts/store";
import { tenantDomainFromEmail } from "@/lib/tenant-domain";
import { EMAIL_BRAND_KITS } from "@/lib/email/brands";
import { brandForHost, sendBrandedEmail } from "@/lib/email/send";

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

/**
 * Seals the executed packet: signed PDF from LibreSign, SHA-256, R2 object, then
 * the executed_agreements row; only then does the deal leave schedules_assembled.
 */
async function sealExecutedPacket(deal: OnboardingDeal): Promise<void> {
  const r2 = readR2AgreementsEnv();
  const domain = tenantDomainFromEmail(deal.contactEmail);
  if (!providerConfigured(deal.signingProvider) || !deal.libresignUuid) {
    return recordStageError(deal, `${deal.signingProvider}_not_configured`, "schedules_assembled");
  }
  if (!r2) return recordStageError(deal, "r2_agreements_not_configured", "schedules_assembled");
  if (!domain) return recordStageError(deal, "unresolvable_tenant_domain", "schedules_assembled");
  const pdf = await downloadSignedPacket(deal);
  if (!pdf.ok) return recordStageError(deal, pdf.error, "schedules_assembled");
  const sha256 = await sha256HexFromArrayBuffer(pdf.bytes.slice().buffer);
  const key = executedAgreementKey(deal.id, sha256);
  try {
    await putExecutedPacket(r2, key, pdf.bytes, sha256);
  } catch {
    return recordStageError(deal, "r2_put_failed", "schedules_assembled");
  }
  // A retried stage keeps the execution time recorded on the first attempt.
  const executedAt = (await executedAgreementForDeal(deal.id))?.executedAt ?? new Date().toISOString();
  const { clientOrgId, engagementId } = await ensureEngagementForDeal({
    dealId: deal.id,
    company: deal.company,
    domain,
    signerEmail: deal.contactEmail,
    planCode: deal.planCode,
  });
  await insertExecutedAgreement({
    dealId: deal.id,
    engagementId,
    clientOrgId,
    instrument: "MSA_V2_6_PLUS_ORDER_FORM",
    schedules: deal.schedules,
    pricingScheduleVersion: PRICING_SCHEDULE_VERSION,
    libresignEnvelopeId: deal.libresignUuid,
    libresignFileId: deal.libresignFileId,
    r2Key: key,
    sha256,
    byteSize: pdf.bytes.byteLength,
    signerName: deal.contactName,
    signerEmail: deal.contactEmail,
    executedAt,
  });
  await raiseActionItem({
    clientOrgId,
    engagementId,
    dealId: deal.id,
    kind: "payment-due",
    title: "PAY FIRST INVOICE",
    detail: "Provisioning starts once the first invoice is paid.",
    assigneeRole: "OWNER",
  });
  const portal = await sendPortalEvent("deal.signed", {
    dealId: deal.id,
    company: deal.company,
    domain,
    planCode: deal.planCode,
    signerName: deal.contactName,
    signerEmail: deal.contactEmail,
    agreement: {
      instrument: "MSA_V2_6_PLUS_ORDER_FORM",
      schedules: deal.schedules,
      pricingScheduleVersion: PRICING_SCHEDULE_VERSION,
      envelopeId: deal.libresignUuid,
      fileId: deal.libresignFileId,
      r2Key: key,
      sha256,
      byteSize: pdf.bytes.byteLength,
      executedAt,
    },
  });
  if (!portal.ok) return recordStageError(deal, portal.error, "schedules_assembled");
  await markLibresignExecuted(deal.id);
  const mailed = await mailAgreementSigned(deal);
  await recordFunnelEvent({
    dealId: deal.id,
    kind: "libresign_executed",
    planCode: deal.planCode,
    company: deal.company,
    contactEmail: deal.contactEmail,
    amountCents: deal.amountCents,
    detail: { sha256, schedules: deal.schedules, mailed },
  });
}

/** Branded "agreement signed" email; the executed copy is kept in the client's portal Vault. */
function mailAgreementSigned(deal: OnboardingDeal): Promise<string> {
  const brand = brandForHost(new URL(connectBaseUrl()).host);
  const portal = portalBaseUrl();
  return sendBrandedEmail({
    event: "signature_completed",
    to: deal.contactEmail,
    template: "signature-completed",
    brand,
    fields: {
      "contact-name": deal.contactName,
      company: deal.company,
      agreement: "Order Form and Master Services Agreement",
      "documents-url": `${portal}/portal/vault`,
      reference: deal.id,
    },
  });
}

/**
 * First payment received (Stripe invoice.paid webhook or operator
 * mark-paid). Idempotent; when this call captured it, provisioning runs at once.
 */
export async function capturePayment(dealId: string, method: PaymentMethod, ref: string): Promise<boolean> {
  const captured = await markPaymentCaptured(dealId, method, ref);
  if (!captured) return false;
  await closeActionItemsForDeal(dealId, "payment-due");
  // Best effort: deal.provisioned closes the same item if this one is lost.
  await sendPortalEvent("deal.paid", { dealId });
  const deal = await getDeal(dealId);
  if (!deal) return true;
  await recordFunnelEvent({
    dealId,
    kind: "payment_captured",
    planCode: deal.planCode,
    company: deal.company,
    contactEmail: deal.contactEmail,
    amountCents: deal.amountCents,
    detail: { method, ref },
  });
  await advance(deal);
  return true;
}

/** Signature is the gate: billing is only ever raised from this transition. */
async function advanceToInvoice(deal: OnboardingDeal): Promise<void> {
  const sub = await createDealSubscription(deal);
  if (!sub.configured) {
    await recordStageError(deal, "stripe_not_configured", "libresign_executed");
    return;
  }
  if (!sub.ok) {
    await recordStageError(deal, `stripe:${sub.error}`, "libresign_executed");
    return;
  }
  await setStripeSubscription(deal.id, sub.customerId, sub.subscriptionId);
  await notifyInvoiceCreated({
    dealId: deal.id,
    company: deal.company,
    planCode: deal.planCode,
    planName: deal.planName,
    amountCents: deal.amountCents + deal.tribunalCents,
    contactEmail: deal.contactEmail,
    contactName: deal.contactName,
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
  "payment_captured",
  "provisioning_pending",
];

/** Provisioning runs only after the first payment is captured. Retries are safe: the */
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

  // Every plan gets an Interceptor tenant (created in AUDIT mode): its sealed records are what the
  // factory copies into the client's VLT. Idempotent, so it runs before the vault call and is safe
  // to repeat on every retry.
  let tenantId: string | null = null;
  const plan = resolveOnboardingPlan(deal.planCode);
  const tribunal = Boolean(deal.tribunal) || Boolean(plan?.tribunalIncluded);
  {
    const tenant = await ensureTenant(
      await tenantIdForDeal(deal.id, deal.company),
      deal.company,
      undefined,
      tribunal,
      plan?.selfServe ? BUILDER_LIMITS : await planLimits(deal.planCode),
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

  // Builder: Clearance tenant and portal only; no provisioner vault, so no WORM retention lock.
  if (plan?.selfServe) {
    await completeProvisioning(deal, domain, tenantId, 200, "", null, BUILDER.retentionDays);
    return;
  }

  const retentionDays = retentionDaysFromOptions(deal.optionsJson);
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
      stripe_customer_id: deal.stripeCustomerId,
      stripe_subscription_id: deal.stripeSubscriptionId,
      addons: deal.tribunal ? [{ plan_code: deal.tribunal, amount_cents: deal.tribunalCents }] : [],
    },
    admin: { name: deal.contactName, email: deal.contactEmail, company: deal.company },
    legal: { signer_name: deal.contactName, executed_at: deal.updatedAt, instrument: "MSA_V2_6_PLUS_ORDER_FORM" },
    compliance: { retention_days: retentionDays },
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
  const infra = provisionedInfra(responseText);
  if (!infra.bucket || !infra.tenantDb) {
    await recordStageError(deal, "provisioner:no_vault", ...PROVISION_STATES);
    return;
  }
  const vault = await registerVault(tenantId, infra.bucket, infra.tenantDb, retentionDays);
  if (!vault.ok) {
    await recordStageError(deal, vault.error, ...PROVISION_STATES);
    return;
  }
  await completeProvisioning(deal, domain, tenantId, status, responseText, infra.bucket, retentionDays);
}

/** Portal, engagement, first-record item and access link, once the tenant (and any vault) exists. */
async function completeProvisioning(
  deal: OnboardingDeal,
  domain: string,
  tenantId: string | null,
  status: number,
  responseText: string,
  bucket: string | null,
  retentionDays: number,
): Promise<void> {
  const portal = await sendPortalEvent("deal.provisioned", {
    dealId: deal.id,
    domain,
    planCode: deal.planCode,
    interval: deal.interval,
    schedules: deal.schedules,
    retentionDays,
    tenantId,
    provisionerResponse: responseText,
  });
  if (!portal.ok) {
    await recordStageError(deal, portal.error, ...PROVISION_STATES);
    return;
  }
  await markProvisioned(deal.id, status, responseText);
  const clientOrgId = `org-${domain}`;
  if (tenantId) await setClientOrgTenant(clientOrgId, tenantId);
  await activateEngagement(deal.id);
  await recordProvisionedInfra(deal.id, responseText, retentionDays);
  await seedEngagementKnowledge({
    clientOrgId,
    engagementId: `eng-${deal.id}`,
    dealId: deal.id,
    planCode: deal.planCode,
    interval: deal.interval,
    schedules: deal.schedules,
    retentionDays,
  });
  await raiseActionItem({
    clientOrgId,
    engagementId: `eng-${deal.id}`,
    dealId: deal.id,
    kind: "first-record",
    title: "SEAL YOUR FIRST RECORD",
    detail: "Send one request through your tenant to confirm the first record is sealed.",
  });
  if (tenantId) await sendAccessLink(deal, tenantId, bucket);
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

/** Self-serve (Builder) Checkout created the deal's subscription; recorded before payment capture. */
export async function recordCheckoutSubscription(dealId: string, customerId: string, subscriptionId: string): Promise<void> {
  await setStripeSubscription(dealId, customerId, subscriptionId);
}

const ACCESS_LINK_DAYS = 14;

const connectBaseUrl = () => process.env.CONNECT_BASE_URL?.trim().replace(/\/+$/, "") || "https://connect.exfct.com";

/** The client portal for this Connect host's brand (the test bed sets RTFCT_PORTAL_BASE_URL). */
export function portalBaseUrl(): string {
  return process.env.RTFCT_PORTAL_BASE_URL?.trim().replace(/\/+$/, "") || `https://${EMAIL_BRAND_KITS[brandForHost(new URL(connectBaseUrl()).host)].portalHost}`;
}

/**
 * Portal sign-up for the signer: the signed order already made them the organization's owner there.
 * With the events secret set, the fragment carries a grant that lets the portal skip email confirmation.
 */
export async function portalSignupUrl(deal: Pick<OnboardingDeal, "contactEmail" | "contactName" | "company">): Promise<string> {
  const url = `${portalBaseUrl()}/account/signup?email=${encodeURIComponent(deal.contactEmail)}`;
  const secret = process.env.PORTAL_EVENTS_SECRET?.trim();
  if (!secret) return url;
  const grant = await signPortalGrant({ email: deal.contactEmail, name: deal.contactName, company: deal.company }, secret);
  return `${url}#g=${grant}`;
}

/** Emails a one-time link; only its hash is stored, and the key itself is issued when the link is opened. */
export async function sendAccessLink(deal: OnboardingDeal, tenantId: string, vaultBucket: string | null = provisionedInfra(deal.provisionResponse ?? "").bucket): Promise<boolean> {
  const base = connectBaseUrl();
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
    portalUrl: await portalSignupUrl(deal),
    expiresAt,
    vaultBucket,
  });
}

/**
 * Drives the deal forward by at most one stage per call, so the caller sees a
 * truthful state and a failed stage is retried on the next poll rather than
 * skipped. Every transition is guarded on the expected prior state in SQL.
 */
export async function advance(deal: OnboardingDeal): Promise<void> {
  if (deal.state === "schedules_assembled") {
    if (!providerConfigured(deal.signingProvider) || !deal.libresignUuid) {
      await recordStageError(deal, `${deal.signingProvider}_not_configured`, "schedules_assembled");
      return;
    }
    const signRequestUuid = await backfillSignerRef(deal);
    if (signRequestUuid) await setSignRequestUuid(deal.id, signRequestUuid);
    if (await isPacketSigned(deal)) await sealExecutedPacket(deal);
    return;
  }
  if (deal.state === "libresign_executed") {
    // Payment capture is event-driven (capturePayment); this stage only raises the invoice.
    // Deals already invoiced in Lago are settled by operator mark-paid, never re-billed in Stripe.
    // Self-serve deals are billed by Stripe Checkout, never by a raised invoice.
    if (!deal.stripeSubscriptionId && !deal.lagoSubscriptionId && !resolveOnboardingPlan(deal.planCode)?.selfServe) await advanceToInvoice(deal);
    return;
  }
  if (deal.state === "payment_captured") {
    await markProvisioningPending(deal.id);
    await advanceToProvisioned({ ...deal, state: "provisioning_pending" });
    return;
  }
  if (deal.state === "provisioning_pending") {
    await advanceToProvisioned(deal);
  }
}
