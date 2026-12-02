/**
 * Standalone portal (eco-portal) -> Connect billing and agreement reads. Connect stays the
 * source of truth for invoices and payment state; the portal only asks.
 * Contract mirrored in eco-portal src/lib/connect-billing.ts:
 *
 *   GET /api/portal-billing?dealId=<id>[&pay=1]   billing state, optional hosted invoice
 *   GET /api/portal-agreement?dealId=<id>         sealed executed-agreement PDF
 *   x-portal-signature: t=<unix seconds>,v1=<hex HMAC-SHA256(PORTAL_EVENTS_SECRET, `${t}.GET ${pathname}${search}`)>
 */
import { constantTimeEqual } from "@/lib/accounts/crypto";
import { hmacSha256Hex } from "@/lib/edge-crypto";

export const PORTAL_REQUEST_TOLERANCE_SECONDS = 300;
const enc = new TextEncoder();

export function portalRequestMessage(url: URL): string {
  return `GET ${url.pathname}${url.search}`;
}

export async function verifyPortalRequest(
  secret: string,
  header: string | null,
  message: string,
  nowSeconds = Math.floor(Date.now() / 1000),
): Promise<boolean> {
  if (!secret || !header) return false;
  const parts = new Map(header.split(",").map((p) => p.trim().split("=", 2) as [string, string]));
  const t = Number(parts.get("t"));
  const v1 = parts.get("v1") ?? "";
  if (!Number.isInteger(t) || Math.abs(nowSeconds - t) > PORTAL_REQUEST_TOLERANCE_SECONDS || !/^[0-9a-f]{64}$/.test(v1)) return false;
  const expected = await hmacSha256Hex(secret, `${t}.${message}`);
  return constantTimeEqual(enc.encode(expected), enc.encode(v1));
}
