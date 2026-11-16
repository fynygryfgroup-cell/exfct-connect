/**
 * Mapping from the public rtfct.net plan catalogue onto Connect's four
 * commercial tiers (which the sovereign provisioner classifies into core
 * posture + retention). rtfct.net owns pricing; Connect only needs to know
 * which tier a plan code provisions as, and whether it is white-label.
 */
import type { RtfctConnectTierId } from "@/lib/rtfct-connect-tiers";

export type OnboardingInterval = "monthly" | "yearly";

export interface ResolvedOnboardingPlan {
  planCode: string;
  base: string;
  interval: OnboardingInterval;
  connectTierId: RtfctConnectTierId;
  whiteLabel: boolean;
  /** Record + Clearance ("+") tier. */
  interceptor: boolean;
}

/** rtfct.net plan base -> Connect commercial tier. */
const BASE_TO_TIER: Readonly<Record<string, RtfctConnectTierId>> = {
  emergent: "foundation",
  practice: "foundation",
  firm: "advanced",
  enterprise: "dedicated_substrate",
  sovereign: "sovereign_vault",
  "emergent-plus": "foundation",
  "practice-plus": "foundation",
  "firm-plus": "advanced",
  "enterprise-plus": "dedicated_substrate",
  "sovereign-plus": "sovereign_vault",
  "sovereign-white-label": "sovereign_vault",
  // Legacy catalogue, kept so deals opened before the 2026 pricing still resolve.
  community_s: "foundation",
  community_m: "foundation",
  community_l: "foundation",
  forensic: "advanced",
  fortress: "advanced",
  dedicated: "dedicated_substrate",
  sovereign_vault: "sovereign_vault",
  sovereign_white_label: "sovereign_vault",
};

/** Bases that may only be sold on a yearly commitment. */
const YEARLY_ONLY = new Set<string>(["sovereign_white_label", "sovereign-white-label"]);
const WHITE_LABEL = YEARLY_ONLY;

export function resolveOnboardingPlan(planCode: unknown): ResolvedOnboardingPlan | null {
  if (typeof planCode !== "string") return null;
  const code = planCode.trim();
  const match = /^(.*)[-_](monthly|yearly)$/.exec(code);
  const base = match?.[1];
  const interval = match?.[2] as OnboardingInterval | undefined;
  if (!base || !interval) return null;
  const connectTierId = BASE_TO_TIER[base];
  if (!connectTierId) return null;
  if (YEARLY_ONLY.has(base) && interval !== "yearly") return null;
  return {
    planCode: code,
    base,
    interval,
    connectTierId,
    whiteLabel: WHITE_LABEL.has(base),
    interceptor: base.endsWith("-plus"),
  };
}

/** Human label for a plan code, e.g. "practice-plus-yearly" -> "Practice+ — Yearly". */
export function planDisplayName(plan: ResolvedOnboardingPlan): string {
  const base = plan.base
    .replace(/-plus$/, "+")
    .split(/[-_]/)
    .map((w) => (w.length <= 1 ? w.toUpperCase() : w.charAt(0).toUpperCase() + w.slice(1)))
    .join(" ");
  return `${base} — ${plan.interval === "yearly" ? "Yearly" : "Monthly"}`;
}

/** The TRIBUNAL add-on is sold on the same interval as its base plan. */
export function resolveTribunalAddOn(code: unknown, interval: OnboardingInterval): string | null {
  return code === `tribunal-${interval}` ? code : null;
}
