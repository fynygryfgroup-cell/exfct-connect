import type { RtfctConnectAdmin, RtfctConnectTierId } from "@/lib/rtfct-connect-tiers";
import { getRtfctConnectTier } from "@/lib/rtfct-connect-tiers";

/** Persisted administrator + wholesale UX fields only (tier lives in URL). */
export const CONNECT_FORM_STORAGE_KEY = "rtfct.connect.form";

/** Deprecated key from prior funnel versions; still read once for migration into form storage. */
export const CONNECT_LEGACY_INTAKE_STORAGE_KEY = "rtfct.connect.intake";

/** Flat annual rate per Wholesale Sub-Vault add-on (USD cents). */
export const WHOLESALE_SUB_VAULT_PRICE_CENTS = 15_000_000;

export type ConnectCheckoutSnapshot = {
  tierName: string;
  priceLabel: string;
  billingCadence: "monthly" | "annual";
  infrastructureType: "multi_tenant" | "single_tenant";
};

export type ConnectCheckoutFormPersisted = {
  admin: RtfctConnectAdmin;
  wholesaleSubVaultCount?: number;
};

export type ConnectIntakeState = {
  tierId: RtfctConnectTierId;
  admin: RtfctConnectAdmin;
  /**
   * Sovereign Vault only: count of initial Wholesale Sub-Vaults ($150,000/yr each).
   * Omitted or 0 for other tiers.
   */
  wholesaleSubVaultCount?: number;
  checkoutSnapshot?: ConnectCheckoutSnapshot;
};

function clampSubVaultCount(n: number): number {
  if (!Number.isFinite(n) || n < 0) return 0;
  return Math.min(500, Math.floor(n));
}

function infrastructureTypeForTier(tierId: RtfctConnectTierId): ConnectCheckoutSnapshot["infrastructureType"] {
  return tierId === "foundation" || tierId === "advanced" ? "multi_tenant" : "single_tenant";
}

/** Normalize intake snapshot for a known tier id (typically from URL) + persisted form. */
export function normalizeConnectIntake(raw: ConnectIntakeState): ConnectIntakeState {
  const tierId = raw.tierId;
  const wholesaleSubVaultCount =
    tierId !== "sovereign_vault" ? 0 : clampSubVaultCount(raw.wholesaleSubVaultCount ?? 0);
  const tier = getRtfctConnectTier(tierId);

  const next: ConnectIntakeState = {
    tierId,
    admin: raw.admin,
    wholesaleSubVaultCount,
  };

  if (tier) {
    next.checkoutSnapshot = {
      tierName: tier.name,
      priceLabel: tier.priceLabel,
      billingCadence: tier.interval === "month" ? "monthly" : "annual",
      infrastructureType: infrastructureTypeForTier(tierId),
    };
  }

  return next;
}

/** LocalStorage only — admin + optional sovereign wholesale counts. Tier is NOT stored here. */
export function persistCheckoutForm(payload: ConnectCheckoutFormPersisted): void {
  try {
    localStorage.setItem(CONNECT_FORM_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    /* quota / disabled */
  }
}

function parseCheckoutFormPersisted(raw: unknown): ConnectCheckoutFormPersisted | null {
  if (!raw || typeof raw !== "object") return null;
  const o = raw as { admin?: unknown; wholesaleSubVaultCount?: unknown };
  const adminRaw = o.admin;
  if (!adminRaw || typeof adminRaw !== "object") return null;
  const a = adminRaw as Partial<RtfctConnectAdmin>;
  if (typeof a.name !== "string" || typeof a.email !== "string" || typeof a.company !== "string") return null;

  let wholesaleSubVaultCount = 0;
  const w = o.wholesaleSubVaultCount;
  if (typeof w === "number" && Number.isFinite(w)) {
    wholesaleSubVaultCount = clampSubVaultCount(w);
  } else if (typeof w === "string" && w.trim()) {
    const n = Number(w);
    if (Number.isFinite(n)) wholesaleSubVaultCount = clampSubVaultCount(n);
  }

  return { admin: { name: a.name, email: a.email, company: a.company }, wholesaleSubVaultCount };
}

/** Read persisted form data; prefers new key, falls back to legacy intake blob shape. */
export function readPersistedCheckoutForm(): ConnectCheckoutFormPersisted | null {
  if (typeof window === "undefined") return null;
  try {
    const cur = localStorage.getItem(CONNECT_FORM_STORAGE_KEY);
    if (cur) {
      const parsed = parseCheckoutFormPersisted(JSON.parse(cur));
      if (parsed) return parsed;
    }
    const leg = localStorage.getItem(CONNECT_LEGACY_INTAKE_STORAGE_KEY);
    if (leg) {
      const parsed = parseCheckoutFormPersisted(JSON.parse(leg));
      if (parsed) return parsed;
    }
  } catch {
    return null;
  }
  return null;
}

/** Build runnable intake given URL-resolved tier + optional LS form snapshot. */
export function buildConnectIntakeForTierFromStorage(
  tierId: RtfctConnectTierId,
  form: ConnectCheckoutFormPersisted | null,
): ConnectIntakeState {
  const admin = form?.admin ?? { name: "", email: "", company: "" };
  const wholesaleSubVaultCount = tierId === "sovereign_vault" ? form?.wholesaleSubVaultCount ?? 0 : 0;
  return normalizeConnectIntake({ tierId, admin, wholesaleSubVaultCount });
}

/** Annual commitment in USD cents (base tier + Sovereign Wholesale add-ons). */
export function connectAnnualCommitmentCents(intake: ConnectIntakeState): number {
  const tier = getRtfctConnectTier(intake.tierId);
  if (!tier) return 0;
  const normalized = normalizeConnectIntake(intake);
  if (normalized.tierId !== "sovereign_vault") return tier.amountCents;
  return tier.amountCents + (normalized.wholesaleSubVaultCount ?? 0) * WHOLESALE_SUB_VAULT_PRICE_CENTS;
}

export function formatUsdAnnualFromCents(cents: number): string {
  const n = cents / 100;
  return `$${n.toLocaleString("en-US", { maximumFractionDigits: 0 })}/yr`;
}

export function formatUsdPerMonthFromCents(cents: number): string {
  const n = cents / 100;
  return `$${n.toLocaleString("en-US", { maximumFractionDigits: 0 })}/mo`;
}
