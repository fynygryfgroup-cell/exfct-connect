/**
 * Browser checkout calls the MSA API on the same host as the funnel (rtfct.net Pages).
 * connect.rtfct.net hosts a separate Express tenant API — not POST /api/connect/msa.
 */
export function connectCheckoutApiUrl(path: string): string {
  const normalized = path.startsWith("/") ? path : `/${path}`;
  if (typeof window !== "undefined") return normalized;
  const base = process.env.CONNECT_BASE_URL?.trim() || "https://connect.rtfct.net";
  return `${base.replace(/\/$/, "")}${normalized}`;
}
