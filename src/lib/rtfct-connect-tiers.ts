export const RTFCT_CONNECT_ENTITY = "CIVITAS_LLC";

export type RtfctConnectTierId = "foundation" | "advanced" | "dedicated_substrate" | "sovereign_vault";

export type RtfctConnectAdmin = {
  name: string;
  email: string;
  company: string;
};

export type RtfctConnectTier = {
  id: RtfctConnectTierId;
  ordinal: string;
  name: string;
  priceLabel: string;
  amountCents: number;
  interval: "month" | "year";
  stripeMode: "subscription" | "invoice";
  summary: string;
  capabilities: readonly string[];
};

export const RTFCT_CONNECT_TIERS: readonly RtfctConnectTier[] = [
  {
    id: "foundation",
    ordinal: "Tier 1",
    name: "Foundation",
    priceLabel: "$3,000/mo",
    amountCents: 300000,
    interval: "month",
    stripeMode: "subscription",
    summary: "Managed RTFCT Connect access for a single institutional team.",
    capabilities: ["Portal activation", "Standard VLT object workflow", "Monthly Credit Card or ACH Billing"],
  },
  {
    id: "advanced",
    ordinal: "Tier 2",
    name: "Advanced",
    priceLabel: "$6,500/mo",
    amountCents: 650000,
    interval: "month",
    stripeMode: "subscription",
    summary: "Higher-touch deployment path for regulated operating groups.",
    capabilities: ["Expanded operator posture", "Policy template selection", "Monthly Credit Card or ACH Billing"],
  },
  {
    id: "dedicated_substrate",
    ordinal: "Tier 3",
    name: "Dedicated Substrate",
    priceLabel: "$180,000/yr",
    amountCents: 18000000,
    interval: "year",
    stripeMode: "invoice",
    summary: "Dedicated commercial posture for production evidence programs.",
    capabilities: ["Dedicated onboarding lane", "BYOP policy intake", "Annual Wire / ACH Invoice"],
  },
  {
    id: "sovereign_vault",
    ordinal: "Tier 4",
    name: "Sovereign Vault",
    priceLabel: "$250,000/yr",
    amountCents: 25000000,
    interval: "year",
    stripeMode: "invoice",
    summary: "Single-tenant Cloudflare D1/R2 silo with Wholesale Sub-Vault provisioning rights.",
    capabilities: [
      "Wholesale Sub-Vault provisioning rights unlocked.",
      "Annual Wire / ACH Invoice",
      "White-label logo intake",
    ],
  },
];

/** Query-string aliases for deep links and funnel navigation (`?tier=`). */
export const RTFCT_CONNECT_TIER_QUERY_ALIASES: Readonly<Record<string, RtfctConnectTierId>> = {
  foundation: "foundation",
  advanced: "advanced",
  dedicated: "dedicated_substrate",
  dedicated_substrate: "dedicated_substrate",
  substrate: "dedicated_substrate",
  sovereign: "sovereign_vault",
  sovereign_vault: "sovereign_vault",
  vault: "sovereign_vault",
};

/** Resolve a tier id from `?tier=` (or equivalent) without trusting arbitrary strings. */
export function resolveTierIdFromSearchParam(raw: string | null | undefined): RtfctConnectTierId | null {
  if (!raw || typeof raw !== "string") return null;
  const key = raw.trim().toLowerCase();
  const aliased = RTFCT_CONNECT_TIER_QUERY_ALIASES[key];
  if (aliased) return aliased;
  const exact = RTFCT_CONNECT_TIERS.find((t) => t.id === key);
  return exact?.id ?? null;
}

/** Canonical short slug used in funnel URLs (`/checkout/msa?tier=…`). All values resolve via {@link resolveTierIdFromSearchParam}. */
export function tierIdToUrlParam(tierId: RtfctConnectTierId): string {
  switch (tierId) {
    case "foundation":
      return "foundation";
    case "advanced":
      return "advanced";
    case "dedicated_substrate":
      return "dedicated";
    case "sovereign_vault":
      return "sovereign";
    default:
      return tierId;
  }
}

export function getRtfctConnectTier(tierId: unknown): RtfctConnectTier | null {
  if (typeof tierId !== "string") return null;
  const resolved = resolveTierIdFromSearchParam(tierId);
  if (!resolved) return null;
  return RTFCT_CONNECT_TIERS.find((tier) => tier.id === resolved) ?? null;
}

export function parseAdmin(raw: unknown): RtfctConnectAdmin | null {
  if (!raw || typeof raw !== "object") return null;
  const value = raw as Partial<Record<keyof RtfctConnectAdmin, unknown>>;
  if (typeof value.name !== "string" || typeof value.email !== "string" || typeof value.company !== "string") {
    return null;
  }

  const admin = {
    name: value.name.trim(),
    email: value.email.trim().toLowerCase(),
    company: value.company.trim(),
  };

  if (!admin.name || !admin.company || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(admin.email)) return null;
  return admin;
}
