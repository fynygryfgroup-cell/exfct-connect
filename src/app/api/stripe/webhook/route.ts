import { NextResponse } from "next/server";
import type Stripe from "stripe";
import { getStripeClient, stripeCryptoProvider } from "@/lib/stripe";
import { handleStripeEvent } from "@/lib/stripe-events";

export const runtime = "edge";

/**
 * Stripe webhook for the platform and its connected subsidiaries (register it
 * twice in the Dashboard: "Your account" and "Connected accounts"; both may
 * share STRIPE_WEBHOOK_SECRET, or set STRIPE_CONNECT_WEBHOOK_SECRET for the
 * second). Handles checkout.session.*, invoice.paid / payment_failed / overdue,
 * customer.subscription.*, billing.alert.triggered and account.updated; see
 * lib/stripe-events.ts. Lifecycle emails go out from lib/lifecycle-mail.ts.
 */
export async function POST(request: Request): Promise<Response> {
  const secrets = [process.env.STRIPE_WEBHOOK_SECRET, process.env.STRIPE_CONNECT_WEBHOOK_SECRET].map((s) => s?.trim()).filter((s): s is string => Boolean(s));
  const stripe = getStripeClient();
  if (!stripe || !secrets.length) return NextResponse.json({ error: "stripe_not_configured" }, { status: 503 });

  const signature = request.headers.get("stripe-signature");
  if (!signature) return NextResponse.json({ error: "missing_signature" }, { status: 400 });
  const raw = await request.text();
  let event: Stripe.Event | null = null;
  for (const secret of secrets) {
    try {
      event = await stripe.webhooks.constructEventAsync(raw, signature, secret, undefined, stripeCryptoProvider);
      break;
    } catch {
      /* try the next secret */
    }
  }
  if (!event) return NextResponse.json({ error: "invalid_signature" }, { status: 400 });

  try {
    const handled = await handleStripeEvent(event);
    return NextResponse.json({ received: true, ...handled });
  } catch (err) {
    // 500 makes Stripe retry; the event row is claimed, so log loudly for the operator.
    console.error("stripe_webhook_failed", event.id, event.type, err instanceof Error ? err.message : err);
    return NextResponse.json({ error: "handler_failed" }, { status: 500 });
  }
}
