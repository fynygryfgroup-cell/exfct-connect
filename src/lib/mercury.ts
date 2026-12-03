/**
 * Mercury Accounts Receivable through the relay on Helix. The Mercury token is allowlisted
 * to the estate's IP, so n8n forwards these paths with the stored token and nothing else.
 * Billing logic stays in Connect; the relay holds none.
 */
import { constantTimeEqual } from "@/lib/accounts/crypto";
import { hmacSha256Hex } from "@/lib/edge-crypto";

export type MercuryReply<T> = { ok: true; status: number; body: T } | { ok: false; status: number; error: string };

const PATHS = /^\/ar\/(customers|invoices)(\/[0-9a-f-]{36}(\/payments|\/cancel)?)?(\?[a-z_]+=[a-z0-9_-]+(&[a-z_]+=[a-z0-9_-]+)*)?$/i;

export function mercuryConfigured(): boolean {
  return Boolean(process.env.MERCURY_RELAY_URL?.trim() && process.env.MERCURY_RELAY_TOKEN?.trim() && process.env.MERCURY_ACCOUNT_ID?.trim());
}

export async function mercury<T>(method: "GET" | "POST", path: string, body?: unknown, fetchImpl: typeof fetch = fetch): Promise<MercuryReply<T>> {
  const url = process.env.MERCURY_RELAY_URL?.trim();
  const token = process.env.MERCURY_RELAY_TOKEN?.trim();
  if (!url || !token) return { ok: false, status: 503, error: "mercury_not_configured" };
  if (!PATHS.test(path)) return { ok: false, status: 400, error: "mercury_path_refused" };
  try {
    const res = await fetchImpl(url, {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
      body: JSON.stringify({ method, path, body: body ?? null }),
    });
    if (!res.ok) {
      await res.body?.cancel();
      return { ok: false, status: res.status, error: `relay:${res.status}` };
    }
    const reply = (await res.json()) as { status?: number; body?: unknown };
    const status = Number(reply.status ?? 0);
    return status >= 200 && status < 300
      ? { ok: true, status, body: reply.body as T }
      : { ok: false, status, error: `mercury:${status}:${JSON.stringify(reply.body ?? "").slice(0, 300)}` };
  } catch (err) {
    return { ok: false, status: 502, error: `relay:${err instanceof Error ? err.message : "network"}` };
  }
}

/** Mercury-Signature: t=<unix seconds>,v1=<hex HMAC-SHA256(secret, `${t}.${rawBody}`)>. */
export async function verifyMercurySignature(secret: string, header: string, raw: string, nowMs = Date.now()): Promise<boolean> {
  const parts = new Map(header.split(",").map((p) => p.trim().split("=", 2) as [string, string]));
  const t = Number(parts.get("t"));
  const v1 = (parts.get("v1") ?? "").toLowerCase();
  if (!Number.isFinite(t) || !/^[0-9a-f]{64}$/.test(v1) || Math.abs(nowMs / 1000 - t) > 300) return false;
  const want = await hmacSha256Hex(secret, `${t}.${raw}`);
  const enc = new TextEncoder();
  return constantTimeEqual(enc.encode(want), enc.encode(v1));
}
