/**
 * Monthly Clearance limits per plan, taken from the public catalogue (Builder from
 * its fixed terms; Sandbox limits live in sandbox.ts). Clearance meters requests, pre-deduplication
 * tokens and Regulation Registry lookups against them and alerts at 80 / 100 / 150 %.
 */
import { BUILDER } from "@/lib/builder";
import type { TenantLimits } from "@/lib/interceptor-tenant";
import { fetchPublicPlans, type PublicPlanCatalogue } from "@/lib/public-plans";

const positive = (v: unknown) => (typeof v === "number" && Number.isInteger(v) && v > 0 ? v : undefined);

function clean(l: { [K in keyof TenantLimits]-?: number | undefined }): TenantLimits {
  const out: TenantLimits = {};
  for (const k of ["requests", "tokens", "registry"] as const) {
    const v = l[k];
    if (v !== undefined) out[k] = v;
  }
  return out;
}

export const BUILDER_LIMITS: TenantLimits = { requests: BUILDER.includedRequests, tokens: BUILDER.includedTokens, registry: BUILDER.includedRegistryChecks };

export function limitsFromCatalogue(catalogue: PublicPlanCatalogue | null, planCode: string): TenantLimits | undefined {
  const plan = [...(catalogue?.record ?? []), ...(catalogue?.clearance ?? [])].find((p) => p.monthly.code === planCode || p.yearly.code === planCode);
  if (!plan?.quotas) return undefined;
  return clean({ requests: positive(plan.quotas.recordRequests), tokens: positive(plan.quotas.tokens), registry: positive(plan.quotas.registryChecks) });
}

export async function planLimits(planCode: string): Promise<TenantLimits | undefined> {
  return limitsFromCatalogue(await fetchPublicPlans(), planCode);
}
