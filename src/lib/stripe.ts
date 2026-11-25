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
