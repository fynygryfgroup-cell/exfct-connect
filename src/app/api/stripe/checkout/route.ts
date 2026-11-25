import { NextResponse } from "next/server";
import { sameOriginJson } from "@/lib/accounts/http";
import { getDeal } from "@/lib/onboarding-store";
import { getStripeClient, stripeConfigured } from "@/lib/stripe";

export const runtime = "edge";

/**
 * Stripe Checkout for the first invoice of a signed deal (card or US bank
 * account / ACH debit). Recurring billing stays in Lago, so this is a one-time
 * `payment` session; the webhook turns completion into payment_captured.
 * Ported from rtfct-vlt RAD04-RTFCT/web-client/src/app/api/stripe/checkout.
 */
export async function POST(request: Request): Promise<Response> {
  if (!sameOriginJson(request)) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const stripe = getStripeClient();
  if (!stripe || !stripeConfigured()) return NextResponse.json({ error: "stripe_not_configured" }, { status: 503 });

  let dealId = "";
  try {
    dealId = String(((await request.json()) as { dealId?: unknown }).dealId ?? "").trim();
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }
  const deal = dealId ? await getDeal(dealId) : null;
  if (!deal) return NextResponse.json({ error: "not_found" }, { status: 404 });
  if (deal.state !== "libresign_executed") return NextResponse.json({ error: "not_payable", state: deal.state }, { status: 409 });

  const origin = process.env.CONNECT_BASE_URL?.trim().replace(/\/+$/, "") || new URL(request.url).origin;
  try {
    const session = await stripe.checkout.sessions.create({
      mode: "payment",
      payment_method_types: ["card", "us_bank_account"],
      customer_email: deal.contactEmail,
      client_reference_id: deal.id,
      metadata: { deal_id: deal.id, plan_code: deal.planCode },
      payment_intent_data: { metadata: { deal_id: deal.id } },
      line_items: [
        {
          quantity: 1,
          price_data: {
            currency: "usd",
            unit_amount: deal.amountCents + deal.tribunalCents,
            product_data: { name: `RTFCT ${deal.planName} — first invoice` },
          },
        },
      ],
      success_url: `${origin}/checkout/${deal.id}?paid=1`,
      cancel_url: `${origin}/checkout/${deal.id}`,
    });
    if (!session.url) return NextResponse.json({ error: "stripe_session_missing_url" }, { status: 502 });
    return NextResponse.json({ ok: true, url: session.url });
  } catch (err) {
    const message = err instanceof Error ? err.message : "stripe_checkout_failed";
    return NextResponse.json({ error: "stripe_checkout_failed", detail: message.slice(0, 200) }, { status: 502 });
  }
}
