import { headers } from "next/headers";
import Stripe from "stripe";
import { connectAnnualCommitmentCents } from "@/lib/connect-intake";
import { prisma } from "@/lib/prisma";
import { getRtfctConnectTier, RTFCT_CONNECT_ENTITY, type RtfctConnectAdmin, type RtfctConnectTierId } from "@/lib/rtfct-connect-tiers";

export {
  getRtfctConnectTier,
  parseAdmin,
  RTFCT_CONNECT_ENTITY,
  RTFCT_CONNECT_TIERS,
  type RtfctConnectAdmin,
  type RtfctConnectTier,
  type RtfctConnectTierId,
} from "@/lib/rtfct-connect-tiers";

export type MsaExecutionRecord = {
  id: string;
  tierId: RtfctConnectTierId;
  admin: RtfctConnectAdmin;
  signerName: string;
  legalExecutedAt: string;
  legalIp: string;
  wholesaleSubVaultCount: number;
  annualCommitmentCents: number;
  /** RTFCT Connect tenant identifier (opaque). */
  connectTenantId: string | null;
  /** Tenant runtime credential — persisted server-side for treasury / automation handoff only. Treat as confidential. */
  connectTenantApiKey: string | null;
};

async function ensureConnectMsaSovereignCredentialColumns(): Promise<void> {
  const statements = [
    "ALTER TABLE connect_msa_executions ADD COLUMN connect_tenant_id TEXT",
    "ALTER TABLE connect_msa_executions ADD COLUMN connect_tenant_api_key TEXT",
  ];
  for (const sql of statements) {
    try {
      await prisma.$executeRawUnsafe(sql);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      if (!message.includes("duplicate column name")) throw error;
    }
  }
}

async function ensureConnectMsaAlterColumns(): Promise<void> {
  const statements = [
    "ALTER TABLE connect_msa_executions ADD COLUMN wholesale_sub_vault_count INTEGER NOT NULL DEFAULT 0",
    "ALTER TABLE connect_msa_executions ADD COLUMN annual_commitment_cents INTEGER NOT NULL DEFAULT 0",
  ];
  for (const sql of statements) {
    try {
      await prisma.$executeRawUnsafe(sql);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      if (!message.includes("duplicate column name")) throw error;
    }
  }
}

async function ensureConnectMsaProCrmColumns(): Promise<void> {
  const statements = [
    "ALTER TABLE connect_msa_executions ADD COLUMN signatory_email TEXT",
    "ALTER TABLE connect_msa_executions ADD COLUMN project_lead_email TEXT",
    "ALTER TABLE connect_msa_executions ADD COLUMN ciso_email TEXT",
    "ALTER TABLE connect_msa_executions ADD COLUMN ap_email TEXT",
    "ALTER TABLE connect_msa_executions ADD COLUMN route_instant_alerts INTEGER NOT NULL DEFAULT 1",
    "ALTER TABLE connect_msa_executions ADD COLUMN route_monthly_summaries INTEGER NOT NULL DEFAULT 1",
    "ALTER TABLE connect_msa_executions ADD COLUMN route_billing INTEGER NOT NULL DEFAULT 1",
  ];
  for (const sql of statements) {
    try {
      await prisma.$executeRawUnsafe(sql);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      if (!message.includes("duplicate column name")) throw error;
    }
  }
}

export async function ensureConnectTables(): Promise<void> {
  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS connect_msa_executions (
      id TEXT NOT NULL PRIMARY KEY,
      tier_id TEXT NOT NULL,
      admin_json TEXT NOT NULL,
      signer_name TEXT NOT NULL,
      legal_executed_at TEXT NOT NULL,
      legal_ip TEXT NOT NULL,
      user_agent TEXT,
      entity TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      wholesale_sub_vault_count INTEGER NOT NULL DEFAULT 0,
      annual_commitment_cents INTEGER NOT NULL DEFAULT 0,
      connect_tenant_id TEXT,
      connect_tenant_api_key TEXT,
      signatory_email TEXT,
      project_lead_email TEXT,
      ciso_email TEXT,
      ap_email TEXT,
      route_instant_alerts INTEGER NOT NULL DEFAULT 1,
      route_monthly_summaries INTEGER NOT NULL DEFAULT 1,
      route_billing INTEGER NOT NULL DEFAULT 1
    )
  `);
  await ensureConnectMsaAlterColumns();
  await ensureConnectMsaSovereignCredentialColumns();
  await ensureConnectMsaProCrmColumns();
  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS connect_checkout_events (
      id TEXT NOT NULL PRIMARY KEY,
      checkout_id TEXT NOT NULL,
      kind TEXT NOT NULL,
      detail_json TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    )
  `);
  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS connect_provision_requests (
      id TEXT NOT NULL PRIMARY KEY,
      checkout_id TEXT NOT NULL,
      payload_json TEXT NOT NULL,
      atlas_status INTEGER,
      atlas_response TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    )
  `);
  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS events_metadata (
      event_id TEXT NOT NULL PRIMARY KEY,
      checkout_id TEXT NOT NULL,
      department_tag TEXT,
      rule_id TEXT,
      action_prevented INTEGER NOT NULL DEFAULT 0,
      recorded_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (checkout_id) REFERENCES connect_msa_executions (id) ON DELETE CASCADE ON UPDATE CASCADE
    )
  `);
  await prisma.$executeRawUnsafe(
    `CREATE INDEX IF NOT EXISTS idx_events_metadata_checkout_recorded ON events_metadata (checkout_id, recorded_at)`,
  );
  await ensureWireProvisioningIntakesTable();
}

async function ensureWireProvisioningIntakesTable(): Promise<void> {
  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS wire_provisioning_intakes (
      id TEXT NOT NULL PRIMARY KEY,
      corporate_email TEXT NOT NULL,
      entity_name TEXT NOT NULL,
      tier_id TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'PENDING_WIRE_TRANSFER',
      msa_checkout_id TEXT,
      request_ip TEXT,
      user_agent TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    )
  `);
  await prisma.$executeRawUnsafe(
    `CREATE INDEX IF NOT EXISTS idx_wire_provisioning_intakes_status ON wire_provisioning_intakes (status)`,
  );
  await prisma.$executeRawUnsafe(
    `CREATE INDEX IF NOT EXISTS idx_wire_provisioning_intakes_tier ON wire_provisioning_intakes (tier_id)`,
  );
}

/** Institutional wire path — Order Form PDF / ledger is manual after FUNDS_CLEARED (not at checkout). */
export async function insertWireProvisioningIntake(input: {
  corporateEmail: string;
  entityName: string;
  tierId: string;
  msaCheckoutId: string | null;
  requestIp: string;
  userAgent: string | null;
}): Promise<{ id: string }> {
  await ensureConnectTables();
  const id = crypto.randomUUID();
  await prisma.$executeRaw`
    INSERT INTO wire_provisioning_intakes (
      id, corporate_email, entity_name, tier_id, status, msa_checkout_id, request_ip, user_agent
    )
    VALUES (
      ${id},
      ${input.corporateEmail},
      ${input.entityName},
      ${input.tierId},
      'PENDING_WIRE_TRANSFER',
      ${input.msaCheckoutId},
      ${input.requestIp},
      ${input.userAgent}
    )
  `;
  return { id };
}

export type ConnectOrgMatrixPatch = {
  signatoryEmail?: string | null;
  projectLeadEmail?: string | null;
  cisoEmail?: string | null;
  apEmail?: string | null;
  routeInstantAlerts?: boolean;
  routeMonthlySummaries?: boolean;
  routeBilling?: boolean;
};

/** Partial update of organizational matrix / notification routing on an MSA execution row. */
export async function patchConnectOrgMatrix(checkoutId: string, patch: ConnectOrgMatrixPatch): Promise<void> {
  await ensureConnectTables();
  const id = checkoutId.trim();
  if (!id) return;

  if (patch.signatoryEmail !== undefined) {
    await prisma.$executeRaw`UPDATE connect_msa_executions SET signatory_email = ${patch.signatoryEmail} WHERE id = ${id}`;
  }
  if (patch.projectLeadEmail !== undefined) {
    await prisma.$executeRaw`UPDATE connect_msa_executions SET project_lead_email = ${patch.projectLeadEmail} WHERE id = ${id}`;
  }
  if (patch.cisoEmail !== undefined) {
    await prisma.$executeRaw`UPDATE connect_msa_executions SET ciso_email = ${patch.cisoEmail} WHERE id = ${id}`;
  }
  if (patch.apEmail !== undefined) {
    await prisma.$executeRaw`UPDATE connect_msa_executions SET ap_email = ${patch.apEmail} WHERE id = ${id}`;
  }
  if (patch.routeInstantAlerts !== undefined) {
    await prisma.$executeRaw`UPDATE connect_msa_executions SET route_instant_alerts = ${patch.routeInstantAlerts ? 1 : 0} WHERE id = ${id}`;
  }
  if (patch.routeMonthlySummaries !== undefined) {
    await prisma.$executeRaw`UPDATE connect_msa_executions SET route_monthly_summaries = ${patch.routeMonthlySummaries ? 1 : 0} WHERE id = ${id}`;
  }
  if (patch.routeBilling !== undefined) {
    await prisma.$executeRaw`UPDATE connect_msa_executions SET route_billing = ${patch.routeBilling ? 1 : 0} WHERE id = ${id}`;
  }
}

/** Inserts categorical trend metadata only (never raw payloads) for Fault Line reporting. */
export async function recordFaultLineTrendEvent(input: {
  checkoutId: string;
  departmentTag: string | null;
  ruleId: string | null;
  actionPrevented: boolean;
}): Promise<string> {
  await ensureConnectTables();
  const eventId = crypto.randomUUID();
  await prisma.$executeRaw`
    INSERT INTO events_metadata (event_id, checkout_id, department_tag, rule_id, action_prevented)
    VALUES (${eventId}, ${input.checkoutId}, ${input.departmentTag}, ${input.ruleId}, ${input.actionPrevented ? 1 : 0})
  `;
  return eventId;
}

function connectPersistenceBaseUrl(): string {
  const raw = process.env.CONNECT_BASE_URL?.trim();
  return raw ? raw.replace(/\/$/, "") : "https://connect.rtfct.net";
}

function connectAdminBearerToken(): string {
  const token = process.env.BEARER_TOKEN?.trim();
  if (!token) throw new Error("BEARER_TOKEN is not configured for MSA execution persistence.");
  return token;
}

type MsaExecutionPersistResponse = {
  id?: string;
  checkout_id?: string;
  legal_executed_at?: string;
  error?: string;
  message?: string;
};

export async function recordMsaExecution(input: {
  tierId: RtfctConnectTierId;
  admin: RtfctConnectAdmin;
  signerName: string;
  ip: string;
  userAgent: string | null;
  wholesaleSubVaultCount: number;
  annualCommitmentCents: number;
  connectTenantId: string | null;
  connectTenantApiKey: string | null;
}): Promise<MsaExecutionRecord> {
  const legalExecutedAt = new Date().toISOString();
  const signerName = input.signerName.trim();
  const execRes = await fetch(`${connectPersistenceBaseUrl()}/api/connect/msa-execution`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${connectAdminBearerToken()}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      signer_name: signerName,
      legal_executed_at: legalExecutedAt,
      legal_ip: input.ip,
      user_agent: input.userAgent,
      entity: RTFCT_CONNECT_ENTITY,
      tier_id: input.tierId,
      admin_json: JSON.stringify(input.admin),
      wholesale_sub_vault_count: input.wholesaleSubVaultCount,
      annual_commitment_cents: input.annualCommitmentCents,
      connect_tenant_id: input.connectTenantId,
      connect_tenant_api_key: input.connectTenantApiKey,
    }),
  });

  let payload: MsaExecutionPersistResponse = {};
  try {
    payload = (await execRes.json()) as MsaExecutionPersistResponse;
  } catch {
    payload = {};
  }

  if (!execRes.ok) {
    const detail = payload.message?.trim() || payload.error;
    throw new Error(detail || "msa_execution_persistence_failed");
  }

  const id = payload.id?.trim() || payload.checkout_id?.trim();
  if (!id) throw new Error("msa_execution_persistence_failed");

  return {
    id,
    tierId: input.tierId,
    admin: input.admin,
    signerName,
    legalExecutedAt: payload.legal_executed_at?.trim() || legalExecutedAt,
    legalIp: input.ip,
    wholesaleSubVaultCount: input.wholesaleSubVaultCount,
    annualCommitmentCents: input.annualCommitmentCents,
    connectTenantId: input.connectTenantId,
    connectTenantApiKey: input.connectTenantApiKey,
  };
}

export async function findMsaExecution(checkoutId: string): Promise<MsaExecutionRecord | null> {
  await ensureConnectTables();
  const rows = await prisma.$queryRaw<
    {
      id: string;
      tier_id: string;
      admin_json: string;
      signer_name: string;
      legal_executed_at: string;
      legal_ip: string;
      wholesale_sub_vault_count: number | null;
      annual_commitment_cents: number | null;
      connect_tenant_id: string | null;
      connect_tenant_api_key: string | null;
    }[]
  >`
    SELECT id, tier_id, admin_json, signer_name, legal_executed_at, legal_ip,
      wholesale_sub_vault_count, annual_commitment_cents,
      connect_tenant_id, connect_tenant_api_key
    FROM connect_msa_executions
    WHERE id = ${checkoutId}
    LIMIT 1
  `;
  const row = rows[0];
  if (!row) return null;
  const tier = getRtfctConnectTier(row.tier_id);
  if (!tier) return null;
  const admin = JSON.parse(row.admin_json) as RtfctConnectAdmin;
  const wholesaleSubVaultCount =
    tier.id === "sovereign_vault" ? Math.max(0, Math.floor(Number(row.wholesale_sub_vault_count ?? 0))) : 0;
  let annualCommitmentCents = Number(row.annual_commitment_cents ?? 0);
  if (!Number.isFinite(annualCommitmentCents) || annualCommitmentCents <= 0) {
    annualCommitmentCents = connectAnnualCommitmentCents({
      tierId: tier.id,
      admin,
      wholesaleSubVaultCount,
    });
  }
  return {
    id: row.id,
    tierId: tier.id,
    admin,
    signerName: row.signer_name,
    legalExecutedAt: row.legal_executed_at,
    legalIp: row.legal_ip,
    wholesaleSubVaultCount,
    annualCommitmentCents,
    connectTenantId:
      typeof row.connect_tenant_id === "string" && row.connect_tenant_id.trim() ? row.connect_tenant_id.trim() : null,
    connectTenantApiKey:
      typeof row.connect_tenant_api_key === "string" && row.connect_tenant_api_key.trim()
        ? row.connect_tenant_api_key.trim()
        : null,
  };
}

export async function recordConnectEvent(input: {
  checkoutId: string;
  kind: string;
  detail: Record<string, unknown>;
}): Promise<void> {
  await ensureConnectTables();
  await prisma.$executeRaw`
    INSERT INTO connect_checkout_events (id, checkout_id, kind, detail_json)
    VALUES (${crypto.randomUUID()}, ${input.checkoutId}, ${input.kind}, ${JSON.stringify(input.detail)})
  `;
}

export async function recordProvisionRequest(input: {
  checkoutId: string;
  payload: Record<string, unknown>;
  atlasStatus: number | null;
  atlasResponse: string | null;
}): Promise<void> {
  await ensureConnectTables();
  await prisma.$executeRaw`
    INSERT INTO connect_provision_requests (id, checkout_id, payload_json, atlas_status, atlas_response)
    VALUES (${crypto.randomUUID()}, ${input.checkoutId}, ${JSON.stringify(input.payload)}, ${input.atlasStatus}, ${input.atlasResponse})
  `;
}

export function getRequestIp(): string {
  const h = headers();
  const forwardedFor = h.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwardedFor || h.get("x-real-ip")?.trim() || "unknown";
}

export function getStripeClient(): Stripe | null {
  const key = process.env.STRIPE_SECRET_KEY?.trim();
  if (!key) return null;
  return new Stripe(key);
}

export function getWebClientBaseUrl(request: Request): string {
  const configured = process.env.RTFCT_WEB_CLIENT_BASE_URL?.trim() || process.env.RTFCT_PORTAL_BASE_URL?.trim();
  if (configured) return configured.replace(/\/$/, "");
  return new URL(request.url).origin;
}
