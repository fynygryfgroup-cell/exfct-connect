/**
 * Tracking header shared with brand-center src/data/collateral.ts (trackingHeader):
 * FYN-TRK/1 · CRM <deal> · SPMS <ref> · VLT <bucket>/08-VLT · <brand>/<doctype> · <check>
 * <bucket> is the provisioned vault bucket when known, else <client-slug>-vlt.
 * <check> is FNV-1a 32-bit (8 hex) of crm|simbio|bucket|brand|doctype, so a filed
 * document and the email that sent it carry the same value.
 */
export const TRACKING_VERSION = "FYN-TRK/1";
export const VAULT_FOLDER = "08-VLT";
export const TRACKING_HEADER_NAME = "X-FYN-Tracking";
export const UNASSIGNED = "unassigned";

export interface TrackingRef {
  crmDealId: string;
  simbioRef: string;
  clientSlug: string;
  brand: string;
  doctype: string;
  /** The provisioned bucket when known; otherwise <client-slug>-vlt. */
  vaultBucket?: string | undefined;
}

export const slugify = (v: string) => v.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
export const vaultBucket = (clientSlug: string) => `${slugify(clientSlug).replace(/-vlt$/, "") || UNASSIGNED}-vlt`;

export function fnv1a(s: string): string {
  let h = 0x811c9dc5;
  const bytes = new TextEncoder().encode(s);
  for (let i = 0; i < bytes.length; i++) h = Math.imul(h ^ bytes[i]!, 0x01000193) >>> 0;
  return h.toString(16).padStart(8, "0");
}

/** The EXFCT kit's slug is still `rtfct`; the tracking line is customer-visible, so it carries the public name. */
export const trackingBrand = (brand: string) => (brand === "rtfct" ? "exfct" : brand);

export function trackingHeader(t: TrackingRef): string {
  const bucket = t.vaultBucket?.trim() || vaultBucket(t.clientSlug);
  const brand = trackingBrand(t.brand);
  const check = fnv1a([t.crmDealId, t.simbioRef, bucket, brand, t.doctype].join("|"));
  return `${TRACKING_VERSION} · CRM ${t.crmDealId} · SPMS ${t.simbioRef} · VLT ${bucket}/${VAULT_FOLDER} · ${brand}/${t.doctype} · ${check}`;
}
