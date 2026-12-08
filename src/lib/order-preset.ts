import type { PlanInterval, PublicPlanCatalogue } from "@/lib/public-plans";

export interface OrderPreset {
  base: string;
  clearance: boolean;
  interval: PlanInterval;
  addons: string[];
}

/**
 * Order-page preselection from exfct.com/plans links: `?plan=firm-plus-monthly&addons=forensic,tribunal-std`.
 * Unknown plans or add-ons are dropped; the server still validates everything at submit.
 */
export function parseOrderPreset(
  plan: string | undefined,
  addons: string | undefined,
  catalogue: PublicPlanCatalogue
): Partial<OrderPreset> {
  const m = /^(.+?)(-plus)?-(monthly|yearly)$/.exec(plan ?? "");
  const root = m?.[1];
  if (!m || !root || !catalogue.record.some((p) => p.base === root)) return {};
  const planBase = m[2] ? `${root}-plus` : root;
  const eligible = new Set(catalogue.addons.filter((a) => a.eligible.includes(planBase)).map((a) => a.base));
  return {
    base: root,
    clearance: Boolean(m[2]),
    interval: m[3] as PlanInterval,
    addons: (addons ?? "").split(",").map((s) => s.trim()).filter((s) => eligible.has(s)),
  };
}
