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
  /** TRIBUNAL comes with the plan (Sovereign) rather than as an add-on. */
  tribunalIncluded: boolean;
  /** Bought by card through Stripe Checkout (Builder): no LibreSign packet, invoice or WORM vault. */
  selfServe: boolean;
}

const SELF_SERVE = new Set<string>(["builder"]);

/** Bases the TRIBUNAL add-on can be bought on, and bases that include it. */
const TRIBUNAL_ELIGIBLE = new Set<string>(["firm", "firm-plus", "enterprise", "enterprise-plus"]);
const TRIBUNAL_INCLUDED = new Set<string>(["sovereign", "sovereign-plus", "sovereign-white-label"]);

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
  builder: "foundation",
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
    tribunalIncluded: TRIBUNAL_INCLUDED.has(base),
    selfServe: SELF_SERVE.has(base),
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

const PRACTICE_AND_UP = ["practice", "practice-plus", "firm", "firm-plus", "enterprise", "enterprise-plus", "sovereign", "sovereign-plus"];

/**
 * Separately billed add-on SKUs, the plan bases each can be bought on, and the
 * name printed on the Order Form. Prices come from the public catalogue.
 */
const ADDONS: Readonly<Record<string, { name: string; eligible: ReadonlySet<string> }>> = {
  // Pricing Schedule 2026.1 single Tribunal SKU, kept so older checkouts still resolve.
  tribunal: { name: "TRIBUNAL", eligible: TRIBUNAL_ELIGIBLE },
  "tribunal-std": { name: "TRIBUNAL OBSERVE", eligible: new Set(["firm", "firm-plus"]) },
  "tribunal-deep": { name: "TRIBUNAL ENFORCE", eligible: new Set(["enterprise", "enterprise-plus"]) },
  forensic: { name: "FORENSIC DISCOVERY MODULE", eligible: new Set(["firm", "firm-plus"]) },
  "dedicated-infra": { name: "DEDICATED SINGLE-TENANT INFRASTRUCTURE", eligible: new Set(["enterprise", "enterprise-plus"]) },
  "internal-branding": { name: "CUSTOM INTERNAL BRANDING", eligible: new Set(PRACTICE_AND_UP) },
};

export interface ResolvedAddOn {
  code: string;
  sku: string;
  name: string;
}

/** An add-on code (`<sku>-<interval>`) sold on this plan, on the plan's interval; null otherwise. */
export function resolveAddOn(code: unknown, plan: Pick<ResolvedOnboardingPlan, "base" | "interval">): ResolvedAddOn | null {
  if (typeof code !== "string") return null;
  const [, sku, interval] = /^(.*)-(monthly|yearly)$/.exec(code) ?? [];
  const addon = sku ? ADDONS[sku] : undefined;
  if (!sku || !addon || interval !== plan.interval || !addon.eligible.has(plan.base)) return null;
  return { code, sku, name: addon.name };
}

export const isTribunalSku = (sku: string): boolean => sku === "tribunal" || sku.startsWith("tribunal-");

/** The TRIBUNAL add-on is sold on Firm and Enterprise plans, on the base plan's interval. */
export function resolveTribunalAddOn(code: unknown, plan: Pick<ResolvedOnboardingPlan, "base" | "interval">): string | null {
  const addon = resolveAddOn(code, plan);
  return addon && isTribunalSku(addon.sku) ? addon.code : null;
}
