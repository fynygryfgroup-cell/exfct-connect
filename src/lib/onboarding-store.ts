/**
 * Durable onboarding/deal state for the signature-gated funnel, persisted in
 * the same Cloudflare D1 as the rest of Connect. The state machine advances
 * strictly forward:
 *
 *   lead_received -> signature_pending -> signature_complete
 *     -> invoice_created -> provisioning_pending -> provisioned
 *
 * with `failed` reachable from any state. All writes are idempotent: repeated
 * status polls re-run the same transition without creating duplicate rows.
 */
import { prisma } from "@/lib/prisma";
import type { RtfctConnectTierId } from "@/lib/rtfct-connect-tiers";

export type OnboardingState =
  | "lead_received"
  | "signature_pending"
  | "signature_complete"
  | "invoice_created"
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
  lagoCustomerId: string | null;
  lagoSubscriptionId: string | null;
  provisionStatus: number | null;
  provisionResponse: string | null;
  error: string | null;
  createdAt: string;
  updatedAt: string;
}

let tableReady = false;

export async function ensureOnboardingTable(): Promise<void> {
  if (tableReady) return;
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
      state TEXT NOT NULL DEFAULT 'lead_received',
      libresign_file_id INTEGER,
      libresign_uuid TEXT,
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
  tableReady = true;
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
}

export async function insertDeal(input: InsertDealInput): Promise<void> {
  await ensureOnboardingTable();
  await prisma.$executeRaw`
    INSERT INTO onboarding_deals (
      id, plan_code, plan_name, amount_cents, interval, connect_tier_id, white_label,
      company, contact_name, contact_email, lead_json, state
    ) VALUES (
      ${input.id}, ${input.planCode}, ${input.planName}, ${input.amountCents}, ${input.interval},
      ${input.connectTierId}, ${input.whiteLabel ? 1 : 0},
      ${input.company}, ${input.contactName}, ${input.contactEmail}, ${input.leadJson}, 'lead_received'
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
  lago_customer_id: string | null;
  lago_subscription_id: string | null;
  provision_status: number | null;
  provision_response: string | null;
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
    lagoCustomerId: row.lago_customer_id,
    lagoSubscriptionId: row.lago_subscription_id,
    provisionStatus: row.provision_status === null ? null : Number(row.provision_status),
    provisionResponse: row.provision_response,
    error: row.error,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function markSignaturePending(
  id: string,
  fileId: number,
  uuid: string,
): Promise<void> {
  await prisma.$executeRaw`
    UPDATE onboarding_deals
    SET state = 'signature_pending', libresign_file_id = ${fileId}, libresign_uuid = ${uuid},
        error = NULL, updated_at = datetime('now')
    WHERE id = ${id}
  `;
}

export async function markSignatureComplete(id: string): Promise<void> {
  await prisma.$executeRaw`
    UPDATE onboarding_deals
    SET state = 'signature_complete', error = NULL, updated_at = datetime('now')
    WHERE id = ${id} AND state = 'signature_pending'
  `;
}

export async function markInvoiceCreated(
  id: string,
  lagoCustomerId: string,
  lagoSubscriptionId: string,
): Promise<void> {
  await prisma.$executeRaw`
    UPDATE onboarding_deals
    SET state = 'invoice_created', lago_customer_id = ${lagoCustomerId},
        lago_subscription_id = ${lagoSubscriptionId}, error = NULL, updated_at = datetime('now')
    WHERE id = ${id} AND state = 'signature_complete'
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
    WHERE id = ${id} AND state IN ('invoice_created', 'provisioning_pending')
  `;
}

export async function setDealError(id: string, error: string): Promise<void> {
  await prisma.$executeRaw`
    UPDATE onboarding_deals
    SET error = ${error.slice(0, 1000)}, updated_at = datetime('now')
    WHERE id = ${id}
  `;
}
