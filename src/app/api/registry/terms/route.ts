import { NextResponse } from "next/server";
import { getStripeClient } from "@/lib/stripe";
import { BUSINESS_LOOKUP_KEY, fetchMsa, REGISTRY_PLANS } from "@/lib/registry-orders";
import { ENTERPRISE } from "@/lib/registry-enterprise";

export const runtime = "edge";

/** The MSA text and hash the checkout shows, the Business price as Stripe holds it, and standard Enterprise. */
export async function GET(): Promise<Response> {
  const msa = await fetchMsa();
  if (!msa) return NextResponse.json({ error: "msa_unavailable" }, { status: 503 });
  const stripe = getStripeClient();
  if (!stripe) return NextResponse.json({ error: "stripe_not_configured" }, { status: 503 });
  const prices = await stripe.prices.list({ lookup_keys: [BUSINESS_LOOKUP_KEY], active: true, limit: 1 });
  const price = prices.data[0];
  if (!price?.unit_amount || !price.recurring) return NextResponse.json({ error: "price_not_found" }, { status: 503 });
  return NextResponse.json({
    msa,
    plans: [
      { code: "business", name: REGISTRY_PLANS.business.name, amountCents: price.unit_amount, currency: price.currency, interval: price.recurring.interval },
      {
        code: "enterprise",
        name: REGISTRY_PLANS.enterprise.name,
        amountCents: ENTERPRISE.monthlyCents,
        currency: "usd",
        interval: "month",
        cadences: [
          { code: "annual", amountCents: ENTERPRISE.annualCents, label: "Annual, upfront by ACH" },
          { code: "monthly", amountCents: ENTERPRISE.monthlyCents, label: "Monthly by card" },
        ],
      },
    ],
  });
}
