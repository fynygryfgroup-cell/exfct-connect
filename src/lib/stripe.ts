import Stripe from "stripe";

/** Card/ACH capture is live only when both the API key and the webhook secret are set. */
export function stripeConfigured(): boolean {
  return Boolean(process.env.STRIPE_SECRET_KEY?.trim() && process.env.STRIPE_WEBHOOK_SECRET?.trim());
}

/** Edge-safe client: fetch transport and SubtleCrypto webhook verification. */
export function getStripeClient(): Stripe | null {
  const key = process.env.STRIPE_SECRET_KEY?.trim();
  if (!key) return null;
  return new Stripe(key, { httpClient: Stripe.createFetchHttpClient() });
}

export const stripeCryptoProvider = Stripe.createSubtleCryptoProvider();

/** Accounts v2 (connected subsidiaries) is preview-only on this platform, so it is pinned and called directly. */
export const STRIPE_V2_VERSION = "2026-05-27.preview";

export type StripeV2Result<T> = { ok: true; data: T } | { ok: false; status: number; error: string };

export async function stripeV2<T>(method: "GET" | "POST", path: string, body?: unknown, idempotencyKey?: string): Promise<StripeV2Result<T>> {
  const key = process.env.STRIPE_SECRET_KEY?.trim();
  if (!key) return { ok: false, status: 503, error: "stripe_not_configured" };
  const headers: Record<string, string> = {
    authorization: `Bearer ${key}`,
    "stripe-version": STRIPE_V2_VERSION,
    "content-type": "application/json",
  };
  if (idempotencyKey) headers["idempotency-key"] = idempotencyKey;
  const res = await fetch(`https://api.stripe.com${path}`, { method, headers, body: body === undefined ? null : JSON.stringify(body) });
  const json = (await res.json().catch(() => ({}))) as { error?: { message?: string; code?: string } };
  if (!res.ok) return { ok: false, status: res.status, error: json.error?.message ?? json.error?.code ?? `http_${res.status}` };
  return { ok: true, data: json as T };
}

/** Stripe Tax on every Checkout session and invoice unless explicitly switched off (STRIPE_AUTOMATIC_TAX=0). */
export function automaticTaxOn(): boolean {
  return process.env.STRIPE_AUTOMATIC_TAX?.trim() !== "0";
}

/** Optional platform fee (percent) kept by FYNYGRYF GROUP LLC on subsidiary subscriptions; unset means none. */
export function platformFeePercent(): number | undefined {
  const n = Number(process.env.STRIPE_PLATFORM_FEE_PERCENT?.trim());
  return Number.isFinite(n) && n > 0 && n < 100 ? n : undefined;
}
