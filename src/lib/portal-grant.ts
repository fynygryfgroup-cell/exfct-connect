/**
 * Connect -> portal sign-up grant. A buyer who reaches the portal from ACCESS has
 * already proved their email by signing, so the portal skips email confirmation
 * for that address. Contract mirrored in eco-portal src/lib/accounts/connect-grant.ts:
 *
 *   v1.<base64url JSON { email, name, company, exp }>.<hex HMAC-SHA256(secret, `portal-signup-grant.v1.${payload}`)>
 *
 * The secret is the Connect -> portal events secret; the prefix keeps a grant from
 * ever verifying as an event signature or the other way round.
 */
import { hmacSha256Hex } from "@/lib/edge-crypto";

export const PORTAL_GRANT_DAYS = 14;

export type PortalGrant = { email: string; name: string; company: string; exp: number };

function base64Url(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export async function signPortalGrant(
  input: { email: string; name: string; company: string },
  secret: string,
  nowMs = Date.now(),
): Promise<string> {
  const exp = Math.floor(nowMs / 1000) + PORTAL_GRANT_DAYS * 86400;
  const payload = base64Url(JSON.stringify({ email: input.email.trim().toLowerCase(), name: input.name, company: input.company, exp }));
  return `v1.${payload}.${await hmacSha256Hex(secret, `portal-signup-grant.v1.${payload}`)}`;
}
