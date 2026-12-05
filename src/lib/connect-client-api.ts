/**
 * Browser checkout calls the MSA API on the same host as the funnel (rtfct.net Pages).
 * The Connect host (connect.exfct.com) serves a separate tenant API — not POST /api/connect/msa.
 */
export function connectCheckoutApiUrl(path: string): string {
  const normalized = path.startsWith("/") ? path : `/${path}`;
  if (typeof window !== "undefined") return normalized;
  const base = process.env.CONNECT_BASE_URL?.trim() || "https://connect.exfct.com";
  return `${base.replace(/\/$/, "")}${normalized}`;
}
