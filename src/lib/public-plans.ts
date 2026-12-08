/**
 * Public plan catalogue, read from exfct.com (rtfct-website lib/plans.ts via
 * GET /api/plans). Connect does not keep its own price list: the picker shows
 * these plans and hands off to the same /commit checkout exfct.com uses.
 */
export type PublicPlanPrice = { code: string; amount: number };

export type PublicPlan = {
  base: string;
  name: string;
  fit: string;
  clearance: boolean;
  yearly: PublicPlanPrice;
  monthly: PublicPlanPrice;
  /** Monthly included usage; non-numeric values (Sovereign "Custom / Negotiated") mean no fixed limit. */
  quotas?: { recordRequests?: unknown; tokens?: unknown; registryChecks?: unknown };
};

/** Separately billed add-ons, sold on `eligible` plan bases and included with `included` ones. */
export type PublicAddOn = {
  base: string;
  name: string;
  fit: string;
  yearly: PublicPlanPrice;
  monthly: PublicPlanPrice;
  eligible: string[];
  included: string[];
};

export type PublicPlanCatalogue = { record: PublicPlan[]; clearance: PublicPlan[]; addons: PublicAddOn[] };

export type PlanInterval = "yearly" | "monthly";

export function rtfctSiteUrl(): string {
  return (process.env.RTFCT_SITE_URL?.trim() || "https://exfct.com").replace(/\/+$/, "");
}

export function commitHref(code: string): string {
  return `${rtfctSiteUrl()}/commit?plan=${encodeURIComponent(code)}`;
}

function isPlan(value: unknown): value is PublicPlan {
  const p = value as PublicPlan;
  return (
    typeof p?.base === "string" &&
    typeof p.name === "string" &&
    typeof p.yearly?.code === "string" &&
    typeof p.yearly.amount === "number" &&
    typeof p.monthly?.code === "string" &&
    typeof p.monthly.amount === "number"
  );
}

export function parsePublicPlans(raw: unknown): PublicPlanCatalogue | null {
  const body = raw as { record?: unknown; clearance?: unknown; addons?: unknown } | null;
  if (!Array.isArray(body?.record) || !Array.isArray(body?.clearance)) return null;
  if (!body.record.every(isPlan) || !body.clearance.every(isPlan)) return null;
  if (body.record.length === 0) return null;
  const strings = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []);
  const addons = Array.isArray(body.addons)
    ? (body.addons as PublicAddOn[])
        .filter((a) => isPlan({ ...a, clearance: false }))
        .map((a) => ({ ...a, eligible: strings(a.eligible), included: strings(a.included) }))
    : [];
  return { record: body.record, clearance: body.clearance, addons };
}

export async function fetchPublicPlans(): Promise<PublicPlanCatalogue | null> {
  try {
    const res = await fetch(`${rtfctSiteUrl()}/api/plans`, { next: { revalidate: 300 } });
    if (!res.ok) return null;
    return parsePublicPlans(await res.json());
  } catch {
    return null;
  }
}

export function formatUsd(amount: number): string {
  return `$${amount.toLocaleString("en-US")}`;
}
