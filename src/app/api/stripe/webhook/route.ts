import { NextResponse } from "next/server";
import type Stripe from "stripe";
import { capturePayment } from "@/lib/onboarding-advance";
import { getStripeClient, stripeCryptoProvider } from "@/lib/stripe";

export const runtime = "edge";

/**
 * Stripe webhook (ported from rtfct-vlt). A paid Checkout session — immediately
 * for cards, via async_payment_succeeded for ACH debit — captures the deal's
 * first payment.
 */
export async function POST(request: Request): Promise<Response> {
  const secret = process.env.STRIPE_WEBHOOK_SECRET?.trim();
  const stripe = getStripeClient();
  if (!stripe || !secret) return NextResponse.json({ error: "stripe_not_configured" }, { status: 503 });

  const signature = request.headers.get("stripe-signature");
  if (!signature) return NextResponse.json({ error: "missing_signature" }, { status: 400 });
  const raw = await request.text();
  let event: Stripe.Event;
  try {
    event = await stripe.webhooks.constructEventAsync(raw, signature, secret, undefined, stripeCryptoProvider);
  } catch {
    return NextResponse.json({ error: "invalid_signature" }, { status: 400 });
  }

  if (event.type === "checkout.session.completed" || event.type === "checkout.session.async_payment_succeeded") {
    const session = event.data.object as Stripe.Checkout.Session;
    const dealId = session.metadata?.deal_id ?? session.client_reference_id ?? "";
    if (dealId && session.payment_status === "paid") {
      const captured = await capturePayment(dealId, "stripe", String(session.payment_intent ?? session.id));
      return NextResponse.json({ received: true, captured });
    }
  }
  return NextResponse.json({ received: true });
}
