import type { SigningProvider, SigningRef } from "@/lib/signing";
import { resolveOnboardingPlan } from "@/lib/onboarding-plans";
/**
 * Durable onboarding/deal state for the signature-gated funnel, persisted in
 * the same Cloudflare D1 as the rest of Connect. The state machine advances
 * strictly forward:
 *
 *   plan_configured -> schedules_assembled -> libresign_executed
 *     -> payment_captured -> provisioning_pending -> provisioned
 *
 * schedules_assembled: packet (Order Form + MSA v2.6 + schedules) is out for
 * LibreSign signature. libresign_executed: signed packet is sealed in R2 and the
 * Stripe subscription is raised. payment_captured: first payment received (Stripe
 * invoice.paid webhook or operator mark-paid).
 *
 * with `failed` reachable from any state. All writes are idempotent: repeated
 * status polls re-run the same transition without creating duplicate rows.
 */
import { prisma } from "@/lib/prisma";
import type { RtfctConnectTierId } from "@/lib/rtfct-connect-tiers";

export type OnboardingState =
  | "plan_configured"
  | "schedules_assembled"
  | "libresign_executed"
  | "payment_captured"
  | "provisioning_pending"
  | "provisioned"
  | "failed";

export interface OnboardingDeal {
  id: string;
  planCode: string;
  planName: string;
  amountCents: number;
  interval: string;
  connectTierId: RtfctConnectTierId;
  whiteLabel: boolean;
  company: string;
  contactName: string;
  contactEmail: string;
  leadJson: string;
  state: OnboardingState;
  libresignFileId: number | null;
  libresignUuid: string | null;
  libresignSignRequestUuid: string | null;
  /** Service holding the packet; the libresign_* columns carry its ids (Documenso: envelope id, recipient token). */
  signingProvider: SigningProvider;
  /** Legacy Lago ids (deals invoiced before the move to Stripe); never written now. */
  lagoCustomerId: string | null;
  lagoSubscriptionId: string | null;
  stripeCustomerId: string | null;
  stripeSubscriptionId: string | null;
  provisionStatus: number | null;
  provisionResponse: string | null;
  interceptorTenantId: string | null;
  /** TRIBUNAL add-on Lago plan code (tribunal-monthly / tribunal-yearly), or null. */
  tribunal: string | null;
  tribunalCents: number;
  accessClaimedAt: string | null;
  /** Order-configurator selections (DealOptions JSON). */
  optionsJson: string;
  /** Schedule ids attached to the signing packet. */
  schedules: string[];
  /** Order Form text exactly as it went into the signing packet; null for deals assembled before it was kept. */
  orderFormText: string | null;
  paymentMethod: string | null;
  paymentRef: string | null;
  paymentCapturedAt: string | null;
  error: string | null;
  createdAt: string;
  updatedAt: string;
}

export async function ensureOnboardingTable(): Promise<void> {
  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS onboarding_deals (
      id TEXT NOT NULL PRIMARY KEY,
      plan_code TEXT NOT NULL,
      plan_name TEXT NOT NULL,
      amount_cents INTEGER NOT NULL,
      interval TEXT NOT NULL,
      connect_tier_id TEXT NOT NULL,
      white_label INTEGER NOT NULL DEFAULT 0,
      company TEXT NOT NULL,
      contact_name TEXT NOT NULL,
      contact_email TEXT NOT NULL,
      lead_json TEXT NOT NULL DEFAULT '{}',
      state TEXT NOT NULL DEFAULT 'plan_configured',
      libresign_file_id INTEGER,
      libresign_uuid TEXT,
      libresign_sign_request_uuid TEXT,
      lago_customer_id TEXT,
      lago_subscription_id TEXT,
      provision_status INTEGER,
      provision_response TEXT,
      error TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    )
  `);
  await prisma.$executeRawUnsafe(
    `CREATE INDEX IF NOT EXISTS idx_onboarding_deals_state ON onboarding_deals (state)`,
  );
  // Deployments created before the signer uuid was tracked already have the
  // table, so CREATE TABLE IF NOT EXISTS above is a no-op for them.
  try {
    await prisma.$executeRawUnsafe(
      `ALTER TABLE onboarding_deals ADD COLUMN libresign_sign_request_uuid TEXT`,
    );
  } catch {
    /* column already present */
  }
  for (const column of [
    "interceptor_tenant_id TEXT",
    "tribunal TEXT",
    "tribunalcents INTEGER",
    "access_claim_hash TEXT",
    "access_claim_expires TEXT",
    "access_claimed_at TEXT",
    "account_org_id TEXT",
    // Normally added by migration 0011; kept here for lazily-created local tables.
    "options_json TEXT NOT NULL DEFAULT '{}'",
    "schedules_json TEXT NOT NULL DEFAULT '[]'",
    "payment_method TEXT",
    "payment_ref TEXT",
    "payment_captured_at TEXT",
    // Normally added by migration 0015.
    "stripe_customer_id TEXT",
    "stripe_subscription_id TEXT",
    "order_form_text TEXT",
    // Normally added by migration 0019.
    "signing_provider TEXT NOT NULL DEFAULT 'libresign'",
  ]) {
    try {
      await prisma.$executeRawUnsafe(`ALTER TABLE onboarding_deals ADD COLUMN ${column}`);
    } catch {
      /* column already present */
    }
  }
}

export interface InsertDealInput {
  id: string;
  planCode: string;
  planName: string;
  amountCents: number;
  interval: string;
  connectTierId: RtfctConnectTierId;
  whiteLabel: boolean;
  company: string;
  contactName: string;
  contactEmail: string;
  leadJson: string;
  optionsJson?: string;
}

export async function insertDeal(input: InsertDealInput): Promise<void> {
  await ensureOnboardingTable();
  await prisma.$executeRaw`
    INSERT INTO onboarding_deals (
      id, plan_code, plan_name, amount_cents, interval, connect_tier_id, white_label,
      company, contact_name, contact_email, lead_json, options_json, state
    ) VALUES (
      ${input.id}, ${input.planCode}, ${input.planName}, ${input.amountCents}, ${input.interval},
      ${input.connectTierId}, ${input.whiteLabel ? 1 : 0},
      ${input.company}, ${input.contactName}, ${input.contactEmail}, ${input.leadJson},
      ${input.optionsJson ?? "{}"}, 'plan_configured'
    )
  `;
}

type DealRow = {
  id: string;
  plan_code: string;
  plan_name: string;
  amount_cents: number;
  interval: string;
  connect_tier_id: string;
  white_label: number;
  company: string;
  contact_name: string;
  contact_email: string;
  lead_json: string;
  state: string;
  libresign_file_id: number | null;
  libresign_uuid: string | null;
  libresign_sign_request_uuid: string | null;
  signing_provider?: string | null;
  lago_customer_id: string | null;
  lago_subscription_id: string | null;
  stripe_customer_id?: string | null;
  stripe_subscription_id?: string | null;
  provision_status: number | null;
  provision_response: string | null;
  interceptor_tenant_id?: string | null;
  tribunal?: string | null;
  tribunalcents?: number | null;
  access_claimed_at?: string | null;
  options_json?: string | null;
  schedules_json?: string | null;
  order_form_text?: string | null;
  payment_method?: string | null;
  payment_ref?: string | null;
  payment_captured_at?: string | null;
  error: string | null;
  created_at: string;
  updated_at: string;
};

export async function getDeal(id: string): Promise<OnboardingDeal | null> {
  await ensureOnboardingTable();
  const rows = await prisma.$queryRaw<DealRow[]>`
    SELECT * FROM onboarding_deals WHERE id = ${id} LIMIT 1
  `;
  const row = rows[0];
  if (!row) return null;
  return {
    id: row.id,
    planCode: row.plan_code,
    planName: row.plan_name,
    amountCents: Number(row.amount_cents),
    interval: row.interval,
    connectTierId: row.connect_tier_id as RtfctConnectTierId,
    whiteLabel: Number(row.white_label) === 1,
    company: row.company,
    contactName: row.contact_name,
    contactEmail: row.contact_email,
    leadJson: row.lead_json,
    state: row.state as OnboardingState,
    libresignFileId: row.libresign_file_id === null ? null : Number(row.libresign_file_id),
    libresignUuid: row.libresign_uuid,
    libresignSignRequestUuid: row.libresign_sign_request_uuid ?? null,
    signingProvider: row.signing_provider === "documenso" ? "documenso" : "libresign",
    lagoCustomerId: row.lago_customer_id,
    lagoSubscriptionId: row.lago_subscription_id,
    stripeCustomerId: row.stripe_customer_id ?? null,
    stripeSubscriptionId: row.stripe_subscription_id ?? null,
    provisionStatus: row.provision_status === null ? null : Number(row.provision_status),
    provisionResponse: row.provision_response,
    interceptorTenantId: row.interceptor_tenant_id ?? null,
    tribunal: row.tribunal ?? null,
    tribunalCents: Number(row.tribunalcents ?? 0),
    accessClaimedAt: row.access_claimed_at ?? null,
    optionsJson: row.options_json ?? "{}",
    schedules: parseJsonArray(row.schedules_json),
    orderFormText: row.order_form_text ?? null,
    paymentMethod: row.payment_method ?? null,
    paymentRef: row.payment_ref ?? null,
    paymentCapturedAt: row.payment_captured_at ?? null,
    error: row.error,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function parseJsonArray(raw: string | null | undefined): string[] {
  try {
    const v = JSON.parse(raw ?? "[]");
    return Array.isArray(v) ? v.map(String) : [];
  } catch {
    return [];
  }
}

/** Recent deals that still have a stage to run, oldest-updated first. */
export async function listAdvanceableDealIds(limit = 50): Promise<string[]> {
  await ensureOnboardingTable();
  const rows = await prisma.$queryRaw<{ id: string }[]>`
    SELECT id FROM onboarding_deals
    WHERE state IN ('schedules_assembled', 'libresign_executed', 'payment_captured', 'provisioning_pending')
      AND created_at >= datetime('now', '-30 days')
    ORDER BY updated_at ASC
    LIMIT ${limit}
  `;
  return rows.map((row) => row.id);
}

/** Records the TRIBUNAL add-on chosen at checkout; billed as its own Lago subscription. */
export async function setDealTribunal(id: string, planCode: string, amountCents: number): Promise<void> {
  await prisma.$executeRaw`
    UPDATE onboarding_deals SET tribunal = ${planCode}, tribunalcents = ${amountCents}, updated_at = datetime('now')
    WHERE id = ${id}
  `;
}

/** Packet assembled and sent for signature; records where it lives and which schedules it carries. */
export async function markSchedulesAssembled(
  id: string,
  ref: SigningRef,
  schedules: readonly string[],
): Promise<void> {
  await prisma.$executeRaw`
    UPDATE onboarding_deals
    SET state = 'schedules_assembled', signing_provider = ${ref.provider}, libresign_file_id = ${ref.fileId},
        libresign_uuid = ${ref.uuid}, libresign_sign_request_uuid = ${ref.signRequestUuid},
        schedules_json = ${JSON.stringify(schedules)},
        error = NULL, updated_at = datetime('now')
    WHERE id = ${id} AND state IN ('plan_configured', 'schedules_assembled')
  `;
}

/** Backfills the signer's sign request uuid when LibreSign withheld it at create time. */
export async function setOrderFormText(id: string, text: string): Promise<void> {
  await prisma.$executeRaw`
    UPDATE onboarding_deals SET order_form_text = ${text} WHERE id = ${id} AND order_form_text IS NULL
  `;
}

export async function setSignRequestUuid(id: string, signRequestUuid: string): Promise<void> {
  await prisma.$executeRaw`
    UPDATE onboarding_deals SET libresign_sign_request_uuid = ${signRequestUuid}, updated_at = datetime('now')
    WHERE id = ${id} AND state = 'schedules_assembled' AND libresign_sign_request_uuid IS NULL
  `;
}

/** Signed packet sealed (executed_agreements row written first). */
export async function markLibresignExecuted(id: string): Promise<void> {
  await prisma.$executeRaw`
    UPDATE onboarding_deals
    SET state = 'libresign_executed', error = NULL, updated_at = datetime('now')
    WHERE id = ${id} AND state = 'schedules_assembled'
  `;
}

/** Self-serve (Builder) clickwrap sealed: same post-signature state as an executed LibreSign packet. */
export async function markClickwrapExecuted(id: string): Promise<void> {
  await prisma.$executeRaw`
    UPDATE onboarding_deals
    SET state = 'libresign_executed', error = NULL, updated_at = datetime('now')
    WHERE id = ${id} AND state = 'plan_configured'
  `;
}

/** Stripe customer + subscription raised; the deal stays in libresign_executed awaiting payment. */
export async function setStripeSubscription(id: string, customerId: string, subscriptionId: string): Promise<void> {
  await prisma.$executeRaw`
    UPDATE onboarding_deals
    SET stripe_customer_id = ${customerId}, stripe_subscription_id = ${subscriptionId},
        error = NULL, updated_at = datetime('now')
    WHERE id = ${id} AND state = 'libresign_executed'
  `;
}

export type PaymentMethod = "lago" | "stripe" | "manual";

/**
 * First payment received. Only a signed deal can be captured; repeats (webhook
 * retries, a second mark-paid) are no-ops. Returns true when this call captured it.
 */
export async function markPaymentCaptured(id: string, method: PaymentMethod, ref: string): Promise<boolean> {
  await ensureOnboardingTable();
  const changed = await prisma.$executeRaw`
    UPDATE onboarding_deals
    SET state = 'payment_captured', payment_method = ${method}, payment_ref = ${ref.slice(0, 200)},
        payment_captured_at = datetime('now'), error = NULL, updated_at = datetime('now')
    WHERE id = ${id} AND state = 'libresign_executed'
  `;
  return Number(changed) > 0;
}

/** Provisioning claimed; a crash mid-call leaves the deal here for the sweep to retry. */
export async function markProvisioningPending(id: string): Promise<void> {
  await prisma.$executeRaw`
    UPDATE onboarding_deals
    SET state = 'provisioning_pending', updated_at = datetime('now')
    WHERE id = ${id} AND state = 'payment_captured'
  `;
}

export async function markProvisioned(
  id: string,
  status: number,
  response: string,
): Promise<void> {
  await prisma.$executeRaw`
    UPDATE onboarding_deals
    SET state = 'provisioned', provision_status = ${status},
        provision_response = ${response.slice(0, 4000)}, error = NULL, updated_at = datetime('now')
    WHERE id = ${id} AND state IN ('payment_captured', 'provisioning_pending')
  `;
}

/**
 * Records why a stage could not complete. Guarded on the state that was being
 * advanced: concurrent pollers race on the same deal, and a loser must not stamp
 * an error onto a deal that another poller already carried forward.
 */
export async function setDealError(
  id: string,
  error: string,
  expectedState: OnboardingState,
  alsoExpected: OnboardingState = expectedState,
): Promise<void> {
  await prisma.$executeRaw`
    UPDATE onboarding_deals
    SET error = ${error.slice(0, 1000)}, updated_at = datetime('now')
    WHERE id = ${id} AND state IN (${expectedState}, ${alsoExpected})
  `;
}

export async function setInterceptorTenant(id: string, tenantId: string): Promise<void> {
  await prisma.$executeRaw`
    UPDATE onboarding_deals SET interceptor_tenant_id = ${tenantId}, updated_at = datetime('now')
    WHERE id = ${id}
  `;
}

/** Stores only the hash of a one-time access link; a new link replaces any unclaimed one. */
export async function setAccessClaim(id: string, claimHash: string, expiresAt: string): Promise<void> {
  await prisma.$executeRaw`
    UPDATE onboarding_deals
    SET access_claim_hash = ${claimHash}, access_claim_expires = ${expiresAt}, access_claimed_at = NULL,
        updated_at = datetime('now')
    WHERE id = ${id} AND state = 'provisioned'
  `;
}

/** Atomically spends a valid, unexpired link and returns the tenant it unlocks. */
export async function spendAccessClaim(
  claimHash: string,
): Promise<{ dealId: string; tenantId: string; tribunal: boolean } | null> {
  await ensureOnboardingTable();
  const changed = await prisma.$executeRaw`
    UPDATE onboarding_deals SET access_claimed_at = datetime('now'), updated_at = datetime('now')
    WHERE access_claim_hash = ${claimHash} AND access_claimed_at IS NULL
      AND access_claim_expires > ${new Date().toISOString()} AND state = 'provisioned'
      AND interceptor_tenant_id IS NOT NULL
  `;
  if (!changed) return null;
  const rows = await prisma.$queryRaw<{ id: string; interceptor_tenant_id: string; tribunal: string | null; plan_code: string }[]>`
    SELECT id, interceptor_tenant_id, tribunal, plan_code FROM onboarding_deals WHERE access_claim_hash = ${claimHash} LIMIT 1
  `;
  const row = rows[0];
  if (!row) return null;
  const tribunal = Boolean(row.tribunal) || Boolean(resolveOnboardingPlan(row.plan_code)?.tribunalIncluded);
  return { dealId: row.id, tenantId: row.interceptor_tenant_id, tribunal };
}

/** Re-opens a spent link when key issuance failed, so the client can retry. */
export async function reopenAccessClaim(claimHash: string): Promise<void> {
  await prisma.$executeRaw`
    UPDATE onboarding_deals SET access_claimed_at = NULL WHERE access_claim_hash = ${claimHash}
  `;
}
