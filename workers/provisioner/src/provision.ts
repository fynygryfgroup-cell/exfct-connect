/**
 * Pure provisioning logic for the sovereign RTFCT provisioner ("ATLAS1").
 *
 * This module holds everything that can be unit-tested without a live
 * Cloudflare account: signature verification, slug/name derivation, and the
 * mapping from Connect's commercial tiers onto the `rtfct-core` customer
 * schema. The Worker entrypoint (index.ts) wires these to real R2/D1.
 */

/** Entity Connect stamps on the payload and the signature header. */
export const RTFCT_CONNECT_ENTITY = "CIVITAS_LLC";

export type ConnectTierId =
  | "foundation"
  | "advanced"
  | "dedicated_substrate"
  | "sovereign_vault";

/** Tiers permitted by the `rtfct-core` customers.tier CHECK constraint. */
export type CoreTier =
  | "community_s"
  | "community_m"
  | "community_l"
  | "forensic"
  | "dedicated"
  | "sovereign_vault"
  | "interceptor";

export type RetentionClass =
  | "standard_1095d"
  | "extended_2555d"
  | "sovereign_indefinite";

/**
 * Commercial tier -> core customer classification. Connect sells four
 * commercial tiers; the vault schema classifies by posture. This mapping is
 * intentionally explicit and centralised so it is reviewable in one place.
 */
export const TIER_TO_CORE: Readonly<Record<ConnectTierId, CoreTier>> = {
  foundation: "forensic",
  advanced: "forensic",
  dedicated_substrate: "dedicated",
  sovereign_vault: "sovereign_vault",
};

export const TIER_TO_RETENTION: Readonly<Record<ConnectTierId, RetentionClass>> = {
  foundation: "standard_1095d",
  advanced: "standard_1095d",
  dedicated_substrate: "extended_2555d",
  sovereign_vault: "sovereign_indefinite",
};

export function isConnectTierId(value: unknown): value is ConnectTierId {
  return (
    value === "foundation" ||
    value === "advanced" ||
    value === "dedicated_substrate" ||
    value === "sovereign_vault"
  );
}

/**
 * The subset of Connect's provisioning payload this worker relies on. Connect
 * sends more (legal, commercial); we validate only what we consume.
 */
export interface ConnectProvisionPayload {
  entity: string;
  checkout_id: string;
  tier: { id: string; name?: string; price_label?: string; interval?: string };
  commercial?: { lago_customer_id?: string | null } | null;
  admin?: { name?: string; email?: string; company?: string } | null;
  legal?: { signer_name?: string } | null;
  connect: {
    domain: string;
    logo?: unknown;
    policy?: Record<string, unknown> | null;
  };
}

export interface ParsedProvision {
  checkoutId: string;
  tierId: ConnectTierId;
  coreTier: CoreTier;
  retentionClass: RetentionClass;
  domain: string;
  orgName: string;
  orgSlug: string;
  customerId: string;
  vaultBucket: string;
  tenantDbName: string;
  /** Requested WORM retention; never below the 1095-day compliance floor. */
  retentionDays: number;
  jurisdiction: string;
  /** Ties the vault to the account being billed for it; null before billing. */
  lagoCustomerId: string | null;
}

/** Lowercase, hyphen-collapsed label safe for R2 bucket names and slugs. */
export function slugify(input: string): string {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .replace(/-{2,}/g, "-");
}

/**
 * Derive a stable slug from a tenant domain: the first DNS label, slugified.
 * `acme-corp.example.com` -> `acme-corp`.
 */
export function slugFromDomain(domain: string): string {
  const firstLabel = domain.trim().toLowerCase().split(".")[0] ?? "";
  return slugify(firstLabel);
}

/**
 * R2 bucket names: 3-63 chars, lowercase alphanumerics and hyphens, no
 * leading/trailing hyphen. We build `rtfct-vault-<parent>-cust-<slug>-NNN`
 * and clamp to the limit, preserving the numeric suffix.
 */
export function vaultBucketName(parent: string, slug: string, ordinal = 1): string {
  const suffix = String(ordinal).padStart(3, "0");
  const p = slugify(parent) || "civitas";
  const base = `rtfct-vault-${p}-cust-`;
  const tail = `-${suffix}`;
  const room = 63 - base.length - tail.length;
  const clampedSlug = slug.slice(0, Math.max(1, room));
  return `${base}${clampedSlug}${tail}`;
}

/** Per-tenant D1 name: `rtfct-tnt-<slug>-NNN`, clamped to the 64-char D1 limit. */
export function tenantDbName(slug: string, ordinal = 1): string {
  const tail = `-${String(ordinal).padStart(3, "0")}`;
  const base = "rtfct-tnt-";
  return `${base}${slug.slice(0, Math.max(1, 64 - base.length - tail.length))}${tail}`;
}

export const COMPLIANCE_RETENTION_FLOOR_DAYS = 1095;

/** Retention in days: the larger of the account floor and what the order bought. */
export function retentionDays(requested: unknown, floor: number = COMPLIANCE_RETENTION_FLOOR_DAYS): number {
  const n = typeof requested === "number" && Number.isInteger(requested) ? requested : 0;
  return Math.max(floor, COMPLIANCE_RETENTION_FLOOR_DAYS, n);
}

export function customerId(slug: string, ordinal = 1): string {
  return `cust-${slug}-${String(ordinal).padStart(3, "0")}`;
}

/**
 * Validate and normalise a decoded Connect payload into everything the D1/R2
 * writes need. Returns a reason string on rejection rather than throwing so
 * the caller can map it to a 4xx without guessing.
 */
export function parseProvisionPayload(
  input: unknown,
  opts: { vaultParent: string; defaultJurisdiction: string; retentionFloorDays?: number | undefined },
): { ok: true; value: ParsedProvision } | { ok: false; error: string } {
  if (typeof input !== "object" || input === null) return { ok: false, error: "body_not_object" };
  const body = input as Record<string, unknown>;

  if (body.entity !== RTFCT_CONNECT_ENTITY) return { ok: false, error: "entity_mismatch" };

  const checkoutId = typeof body.checkout_id === "string" ? body.checkout_id.trim() : "";
  if (!checkoutId) return { ok: false, error: "missing_checkout_id" };

  const tier = body.tier as Record<string, unknown> | undefined;
  const tierId = tier?.id;
  if (!isConnectTierId(tierId)) return { ok: false, error: "invalid_tier" };

  const connect = body.connect as Record<string, unknown> | undefined;
  const domain = typeof connect?.domain === "string" ? connect.domain.trim().toLowerCase() : "";
  if (!/^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?(\.[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?)+$/.test(domain)) {
    return { ok: false, error: "invalid_domain" };
  }

  const slug = slugFromDomain(domain);
  if (!slug) return { ok: false, error: "unresolvable_slug" };

  const commercial = body.commercial as Record<string, unknown> | undefined;
  const lagoCustomerId =
    typeof commercial?.lago_customer_id === "string" && commercial.lago_customer_id.trim()
      ? commercial.lago_customer_id.trim()
      : null;

  const admin = body.admin as Record<string, unknown> | undefined;
  const orgName =
    (typeof admin?.company === "string" && admin.company.trim()) ||
    (typeof admin?.name === "string" && admin.name.trim()) ||
    domain;

  return {
    ok: true,
    value: {
      checkoutId,
      tierId,
      coreTier: TIER_TO_CORE[tierId],
      retentionClass: TIER_TO_RETENTION[tierId],
      domain,
      orgName,
      orgSlug: slug,
      customerId: customerId(slug),
      vaultBucket: vaultBucketName(opts.vaultParent, slug),
      tenantDbName: tenantDbName(slug),
      retentionDays: retentionDays(
        (body.compliance as { retention_days?: unknown } | undefined)?.retention_days,
        opts.retentionFloorDays,
      ),
      jurisdiction: opts.defaultJurisdiction || "US",
      lagoCustomerId,
    },
  };
}

/** HMAC-SHA256 hex of `message` under `secret`, using Web Crypto (edge-safe). */
export async function hmacSha256Hex(secret: string, message: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(message));
  return Array.from(new Uint8Array(sig), (b) => b.toString(16).padStart(2, "0")).join("");
}

/** Constant-time string compare to avoid leaking the signature via timing. */
export function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

/**
 * Verify the `x-rtfct-signature: sha256=<hex>` header Connect sends over the
 * raw request body. Returns false for any malformed or mismatched signature.
 */
export async function verifySignature(
  secret: string,
  rawBody: string,
  header: string | null,
): Promise<boolean> {
  if (!header) return false;
  const [scheme, provided] = header.split("=", 2);
  if (scheme !== "sha256" || !provided) return false;
  const expected = await hmacSha256Hex(secret, rawBody);
  return timingSafeEqual(expected.toLowerCase(), provided.toLowerCase());
}

/** Random 32-byte hex seed for a tenant's vault anchor. */
export function vaultAnchorSeed(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

/** Current billing period as `YYYY-MM` (UTC). */
export function billingPeriod(now: Date = new Date()): string {
  return `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, "0")}`;
}
