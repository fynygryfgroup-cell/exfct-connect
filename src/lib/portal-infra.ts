/**
 * Tenant infrastructure and usage governance on engagements (migration 0012):
 * provisioner results, the 80% / 150% usage alerts, and the non-destructive
 * 30-day suspension.
 */
import { prisma } from "@/lib/prisma";
import { raiseActionItem } from "@/lib/portal-store";

export const SUSPENSION_GRACE_DAYS = 30;

export function retentionDaysFromOptions(optionsJson: string): number {
  try {
    const days = Number((JSON.parse(optionsJson) as { retentionDays?: unknown }).retentionDays);
    return Number.isInteger(days) && days > 1095 ? days : 1095;
  } catch {
    return 1095;
  }
}

/** Stores the tenant D1 and vault bucket the provisioner reported for this deal. */
export async function recordProvisionedInfra(dealId: string, responseText: string, retentionDays: number): Promise<void> {
  let tenantDb: string | null = null;
  let bucket: string | null = null;
  try {
    const body = JSON.parse(responseText) as { provisioned?: { vault_bucket?: string; tenant_db?: { name?: string } } };
    tenantDb = body.provisioned?.tenant_db?.name ?? null;
    bucket = body.provisioned?.vault_bucket ?? null;
  } catch {
    /* provisioner response without infra fields */
  }
  await prisma.$executeRaw`
    UPDATE engagements SET tenant_db_name = COALESCE(${tenantDb}, tenant_db_name),
      r2_vault_bucket = COALESCE(${bucket}, r2_vault_bucket), retention_days = ${retentionDays}, updated_at = datetime('now')
    WHERE deal_id = ${dealId}`;
}

/** Lago `alert.triggered`: 80% raises a warning item; 150% starts the suspension clock. */
export async function applyUsageAlert(dealId: string, meter: string, thresholds: readonly string[]): Promise<boolean> {
  const rows = await prisma.$queryRaw<{ id: string; client_org_id: string; overage_150_since: string | null }[]>`
    SELECT id, client_org_id, overage_150_since FROM engagements WHERE deal_id = ${dealId}`;
  const e = rows[0];
  if (!e) return false;
  const label = meter.replace(/_/g, " ").toUpperCase();
  if (thresholds.includes("warning-80")) {
    await raiseActionItem({ clientOrgId: e.client_org_id, engagementId: e.id, dealId, kind: `usage-80-${meter}`, title: `${label} AT 80% OF INCLUDED`, assigneeRole: "OWNER" });
  }
  if (thresholds.includes("suspend-150")) {
    if (!e.overage_150_since) {
      await prisma.$executeRaw`UPDATE engagements SET overage_150_since = ${new Date().toISOString()} WHERE id = ${e.id}`;
    }
    await raiseActionItem({
      clientOrgId: e.client_org_id,
      engagementId: e.id,
      dealId,
      kind: `usage-150-${meter}`,
      title: `${label} AT 150% — UPGRADE WITHIN ${SUSPENSION_GRACE_DAYS} DAYS`,
      detail: "New requests are queued, never dropped, if usage stays at 150% for 30 days.",
      assigneeRole: "OWNER",
    });
  }
  return true;
}

/** Status only: the data plane queues new requests and no Record is touched. Holds are never overridden. */
export async function suspendLapsedOverages(now = new Date()): Promise<number> {
  const cutoff = new Date(now.getTime() - SUSPENSION_GRACE_DAYS * 86400000).toISOString();
  return prisma.$executeRaw`
    UPDATE engagements SET status = 'SUSPENDED', updated_at = datetime('now')
    WHERE status = 'ACTIVE' AND overage_150_since IS NOT NULL AND overage_150_since <= ${cutoff}`;
}
