import { prisma } from "@/lib/prisma";
import { ensureConnectTables, type MsaExecutionRecord } from "@/lib/rtfct-connect";
import {
  getRtfctConnectTier,
  parseAdmin,
  RTFCT_CONNECT_ENTITY,
  type RtfctConnectAdmin,
  type RtfctConnectTierId,
} from "@/lib/rtfct-connect-tiers";

export type PersistMsaExecutionInput = {
  tierId: RtfctConnectTierId;
  admin: RtfctConnectAdmin;
  signerName: string;
  legalExecutedAt: string;
  ip: string;
  userAgent: string | null;
  wholesaleSubVaultCount: number;
  annualCommitmentCents: number;
  connectTenantId: string | null;
  connectTenantApiKey: string | null;
};

/** D1 insert for MSA checkout rows — invoked only from `/api/connect/msa-execution`. */
export async function persistMsaExecutionRow(input: PersistMsaExecutionInput): Promise<MsaExecutionRecord> {
  await ensureConnectTables();
  const id = crypto.randomUUID();
  const signerName = input.signerName.trim();
  await prisma.$executeRaw`
    INSERT INTO connect_msa_executions (
      id, tier_id, admin_json, signer_name, legal_executed_at, legal_ip, user_agent, entity,
      wholesale_sub_vault_count, annual_commitment_cents, connect_tenant_id, connect_tenant_api_key
    )
    VALUES (
      ${id}, ${input.tierId}, ${JSON.stringify(input.admin)}, ${signerName}, ${input.legalExecutedAt}, ${input.ip}, ${input.userAgent}, ${RTFCT_CONNECT_ENTITY},
      ${input.wholesaleSubVaultCount}, ${input.annualCommitmentCents}, ${input.connectTenantId}, ${input.connectTenantApiKey}
    )
  `;
  return {
    id,
    tierId: input.tierId,
    admin: input.admin,
    signerName,
    legalExecutedAt: input.legalExecutedAt,
    legalIp: input.ip,
    wholesaleSubVaultCount: input.wholesaleSubVaultCount,
    annualCommitmentCents: input.annualCommitmentCents,
    connectTenantId: input.connectTenantId,
    connectTenantApiKey: input.connectTenantApiKey,
  };
}

export function parseMsaExecutionPersistBody(body: Record<string, unknown>): PersistMsaExecutionInput | null {
  const tier = getRtfctConnectTier(body.tier_id);
  const signerName = typeof body.signer_name === "string" ? body.signer_name.trim() : "";
  const legalExecutedAt = typeof body.legal_executed_at === "string" ? body.legal_executed_at.trim() : "";
  const ip = typeof body.legal_ip === "string" ? body.legal_ip.trim() : "";
  const entity = typeof body.entity === "string" ? body.entity.trim() : "";
  if (!tier || !signerName || !legalExecutedAt || !ip || entity !== RTFCT_CONNECT_ENTITY) return null;

  let admin: RtfctConnectAdmin | null = null;
  if (typeof body.admin_json === "string") {
    try {
      admin = parseAdmin(JSON.parse(body.admin_json) as unknown);
    } catch {
      admin = null;
    }
  } else {
    admin = parseAdmin(body.admin_json);
  }
  if (!admin) return null;

  const wholesaleRaw = body.wholesale_sub_vault_count;
  const wholesaleSubVaultCount =
    typeof wholesaleRaw === "number" && Number.isFinite(wholesaleRaw) ?
      Math.min(500, Math.max(0, Math.floor(wholesaleRaw)))
    : 0;
  const annualRaw = body.annual_commitment_cents;
  const annualCommitmentCents =
    typeof annualRaw === "number" && Number.isFinite(annualRaw) ? Math.max(0, Math.floor(annualRaw)) : 0;

  const connectTenantId =
    typeof body.connect_tenant_id === "string" && body.connect_tenant_id.trim() ? body.connect_tenant_id.trim() : null;
  const connectTenantApiKey =
    typeof body.connect_tenant_api_key === "string" && body.connect_tenant_api_key.trim()
      ? body.connect_tenant_api_key.trim()
      : null;
  const userAgent = typeof body.user_agent === "string" ? body.user_agent : null;

  return {
    tierId: tier.id,
    admin,
    signerName,
    legalExecutedAt,
    ip,
    userAgent,
    wholesaleSubVaultCount,
    annualCommitmentCents,
    connectTenantId,
    connectTenantApiKey,
  };
}
