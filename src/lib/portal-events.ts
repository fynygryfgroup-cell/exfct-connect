/**
 * Connect -> standalone portal (eco-portal) deal milestones. The portal owns
 * client-facing records; Connect stays the source of truth for deals and
 * billing. Contract mirrored in eco-portal src/lib/connect-events.ts:
 *
 *   POST ${PORTAL_EVENTS_URL}
 *   x-connect-signature: t=<unix seconds>,v1=<hex HMAC-SHA256(secret, `${t}.${rawBody}`)>
 *   { id, type, created, data }
 *
 * Event ids are deterministic (`<type>:<dealId>`) so retries are deduplicated.
 * Unset (or non-https) PORTAL_EVENTS_URL means no standalone portal yet: nothing is sent.
 */
import { hmacSha256Hex } from "@/lib/edge-crypto";

export type PortalEventType = "deal.signed" | "deal.paid" | "deal.provisioned";
export type PortalEventResult = { ok: true; sent: boolean } | { ok: false; error: string };

export function portalEventsConfig(): { url: string; secret: string } | null {
  const url = process.env.PORTAL_EVENTS_URL?.trim();
  const secret = process.env.PORTAL_EVENTS_SECRET?.trim();
  // Signer details travel in the body, so only TLS endpoints are used.
  return url && secret && isHttps(url) ? { url, secret } : null;
}

function isHttps(url: string): boolean {
  try {
    return new URL(url).protocol === "https:";
  } catch {
    return false;
  }
}

export async function portalEventSignature(secret: string, body: string, t: number): Promise<string> {
  return `t=${t},v1=${await hmacSha256Hex(secret, `${t}.${body}`)}`;
}

export async function sendPortalEvent(
  type: PortalEventType,
  data: { dealId: string } & Record<string, unknown>,
  fetchImpl: typeof fetch = fetch,
): Promise<PortalEventResult> {
  const cfg = portalEventsConfig();
  if (!cfg) return { ok: true, sent: false };
  const t = Math.floor(Date.now() / 1000);
  const body = JSON.stringify({ id: `${type}:${data.dealId}`, type, created: t, data });
  try {
    const res = await fetchImpl(cfg.url, {
      method: "POST",
      headers: { "content-type": "application/json", "x-connect-signature": await portalEventSignature(cfg.secret, body, t) },
      body,
    });
    return res.ok ? { ok: true, sent: true } : { ok: false, error: `portal_events:${res.status}` };
  } catch (err) {
    return { ok: false, error: `portal_events:${err instanceof Error ? err.message : "network"}` };
  }
}
