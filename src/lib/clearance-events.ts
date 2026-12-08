/**
 * Events Clearance posts to Connect: usage alerts at 80 / 100 / 150 % of a monthly
 * limit, and Deferred-Audit Registry checks that came back `block` on reconciliation.
 */
import { suspendTenant } from "@/lib/interceptor-tenant";
import { mailClearanceUsage } from "@/lib/lifecycle-mail";
import { startOverageNotice } from "@/lib/portal-infra";
import { prisma } from "@/lib/prisma";

export type UsageThresholdEvent = { type: "usage-threshold"; tenant: string; period: string; meter: string; threshold: number; used: number; limit: number };
export type ReconciledBlockEvent = { type: "registry-reconciled-block"; tenant: string; artifact: string | null; ts: string };
export type ClearanceEvent = UsageThresholdEvent | ReconciledBlockEvent;

const METERS = ["requests", "tokens", "registry"];

export function parseClearanceEvent(raw: unknown): ClearanceEvent | null {
  const e = raw as Record<string, unknown> | null;
  if (!e || typeof e.tenant !== "string" || !/^[a-z0-9-]{1,64}$/.test(e.tenant)) return null;
  if (e.type === "usage-threshold") {
    const nums = [e.threshold, e.used, e.limit].every((n) => typeof n === "number" && Number.isFinite(n) && n >= 0);
    if (!nums || !METERS.includes(String(e.meter)) || typeof e.period !== "string") return null;
    return e as unknown as UsageThresholdEvent;
  }
  if (e.type === "registry-reconciled-block") return { type: e.type, tenant: e.tenant, artifact: typeof e.artifact === "string" ? e.artifact : null, ts: String(e.ts ?? "") };
  return null;
}

/** Sandbox tenants are capped: reaching 100 % of any meter pauses them. */
export const isSandboxTenant = (tenant: string) => tenant.startsWith("sbx-");

async function dealForTenant(tenant: string): Promise<string | null> {
  const row = (await prisma.$queryRaw<{ id: string }[]>`SELECT id FROM onboarding_deals WHERE interceptor_tenant_id = ${tenant} LIMIT 1`)[0];
  return row?.id ?? null;
}

export async function handleClearanceEvent(e: ClearanceEvent, now = new Date()): Promise<string> {
  if (e.type === "registry-reconciled-block") {
    console.warn("clearance: deferred Registry check returned block", e.tenant, e.artifact);
    return "reconciled_block_logged";
  }
  if (isSandboxTenant(e.tenant)) {
    if (e.threshold < 100) return "sandbox_warning";
    const r = await suspendTenant(e.tenant);
    return r.ok ? "sandbox_capped" : `sandbox_cap_failed:${r.error}`;
  }
  const dealId = await dealForTenant(e.tenant);
  if (!dealId) return "no_deal";
  if (e.threshold >= 150) await startOverageNotice(dealId, now);
  const mail = await mailClearanceUsage(dealId, e);
  return `usage_${e.threshold}:${mail}`;
}
