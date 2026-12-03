/**
 * Tenant infrastructure and usage governance on engagements (migration 0012):
 * provisioner results, the 80% / 150% usage alerts, and the non-destructive
 * 30-day suspension.
 */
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

/** The vault bucket in a provisioner response, or null. */
export function vaultBucketFromResponse(responseText: string): string | null {
  try {
    const bucket = (JSON.parse(responseText) as { provisioned?: { vault_bucket?: unknown } }).provisioned?.vault_bucket;
    return typeof bucket === "string" && bucket.trim() ? bucket.trim() : null;
  } catch {
    return null;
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

/** Status only: the data plane queues new requests and no Record is touched. Holds are never overridden. */
export async function suspendLapsedOverages(now = new Date()): Promise<number> {
  const cutoff = new Date(now.getTime() - SUSPENSION_GRACE_DAYS * 86400000).toISOString();
  return prisma.$executeRaw`
    UPDATE engagements SET status = 'SUSPENDED', updated_at = datetime('now')
    WHERE status = 'ACTIVE' AND overage_150_since IS NOT NULL AND overage_150_since <= ${cutoff}`;
}
