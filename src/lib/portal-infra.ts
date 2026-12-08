/**
 * Tenant infrastructure and usage governance on engagements (migration 0012):
 * provisioner results, the 80% / 150% usage alerts, and the non-destructive
 * 30-day suspension.
 */
import { suspendTenant } from "@/lib/interceptor-tenant";
import { prisma } from "@/lib/prisma";

export const SUSPENSION_GRACE_DAYS = 30;

export function retentionDaysFromOptions(optionsJson: string): number {
  try {
    const days = Number((JSON.parse(optionsJson) as { retentionDays?: unknown }).retentionDays);
    return Number.isInteger(days) && days > 1095 ? days : 1095;
  } catch {
    return 1095;
  }
}

/** The tenant D1 and vault bucket named in a provisioner response. */
export function provisionedInfra(responseText: string): { tenantDb: string | null; bucket: string | null } {
  try {
    const body = JSON.parse(responseText) as { provisioned?: { vault_bucket?: string; tenant_db?: { name?: string } } };
    return { tenantDb: body.provisioned?.tenant_db?.name ?? null, bucket: body.provisioned?.vault_bucket ?? null };
  } catch {
    return { tenantDb: null, bucket: null };
  }
}

/** Stores the tenant D1 and vault bucket the provisioner reported for this deal. */
export async function recordProvisionedInfra(dealId: string, responseText: string, retentionDays: number): Promise<void> {
  const { tenantDb, bucket } = provisionedInfra(responseText);
  await prisma.$executeRaw`
    UPDATE engagements SET tenant_db_name = COALESCE(${tenantDb}, tenant_db_name),
      r2_vault_bucket = COALESCE(${bucket}, r2_vault_bucket), retention_days = ${retentionDays}, updated_at = datetime('now')
    WHERE deal_id = ${dealId}`;
}

/** Clearance reported usage above 150 % of a limit: starts the 30-day notice (kept if already running). */
export async function startOverageNotice(dealId: string, now = new Date()): Promise<void> {
  await prisma.$executeRaw`
    UPDATE engagements SET overage_150_since = COALESCE(overage_150_since, ${now.toISOString()}), updated_at = datetime('now')
    WHERE deal_id = ${dealId}`;
}

/** A paid invoice ends the unpaid overage notice. */
export async function clearOverageNotice(dealId: string): Promise<void> {
  await prisma.$executeRaw`
    UPDATE engagements SET overage_150_since = NULL, updated_at = datetime('now')
    WHERE deal_id = ${dealId} AND overage_150_since IS NOT NULL`;
}

/**
 * Over 150 % and 30 days unpaid: Clearance pauses the tenant (requests get 423) and the
 * engagement is marked suspended. Nothing is deleted. Holds are never overridden.
 */
export async function suspendLapsedOverages(now = new Date()): Promise<number> {
  const cutoff = new Date(now.getTime() - SUSPENSION_GRACE_DAYS * 86400000).toISOString();
  const lapsed = await prisma.$queryRaw<{ id: string; tenant: string | null }[]>`
    SELECT e.id AS id, d.interceptor_tenant_id AS tenant FROM engagements e
    LEFT JOIN onboarding_deals d ON d.id = e.deal_id
    WHERE e.status = 'ACTIVE' AND e.overage_150_since IS NOT NULL AND e.overage_150_since <= ${cutoff}`;
  let suspended = 0;
  for (const row of lapsed) {
    if (row.tenant && !(await suspendTenant(row.tenant)).ok) continue;
    suspended += Number(await prisma.$executeRaw`
      UPDATE engagements SET status = 'SUSPENDED', updated_at = datetime('now') WHERE id = ${row.id} AND status = 'ACTIVE'`);
  }
  return suspended;
}
