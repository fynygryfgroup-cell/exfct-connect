import { NextResponse } from "next/server";
import { getStripeClient } from "@/lib/stripe";
import { fetchMsa, REGISTRY_PLANS } from "@/lib/registry-orders";

export const runtime = "edge";

/** The MSA text and hash the checkout shows, and the Business price as Stripe holds it. */
export async function GET(): Promise<Response> {
  const msa = await fetchMsa();
  if (!msa) return NextResponse.json({ error: "msa_unavailable" }, { status: 503 });
  const stripe = getStripeClient();
  if (!stripe) return NextResponse.json({ error: "stripe_not_configured" }, { status: 503 });
  const plan = REGISTRY_PLANS.business;
  const prices = await stripe.prices.list({ lookup_keys: [plan.lookupKey], active: true, limit: 1 });
  const price = prices.data[0];
  if (!price?.unit_amount || !price.recurring) return NextResponse.json({ error: "price_not_found" }, { status: 503 });
  return NextResponse.json({
    msa,
    plans: [{ code: "business", name: plan.name, amountCents: price.unit_amount, currency: price.currency, interval: price.recurring.interval }],
  });
}
