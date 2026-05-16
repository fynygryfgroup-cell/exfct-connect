import { NextResponse } from "next/server";
import Stripe from "stripe";
import { getStripeClient, recordConnectEvent, RTFCT_CONNECT_ENTITY } from "@/lib/rtfct-connect";

export const runtime = "edge";

export async function POST(request: Request): Promise<Response> {
  const stripe = getStripeClient();
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET?.trim();
  const signature = request.headers.get("stripe-signature");
  if (!stripe || !webhookSecret) return NextResponse.json({ error: "stripe_webhook_not_configured" }, { status: 501 });
  if (!signature) return NextResponse.json({ error: "missing_signature" }, { status: 400 });

  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(await request.text(), signature, webhookSecret);
  } catch {
    return NextResponse.json({ error: "invalid_signature" }, { status: 400 });
  }

  switch (event.type) {
    case "checkout.session.completed": {
      const session = event.data.object as Stripe.Checkout.Session;
      const checkoutId = session.metadata?.checkout_id || session.client_reference_id;
      if (checkoutId && session.metadata?.entity === RTFCT_CONNECT_ENTITY) {
        await recordConnectEvent({
          checkoutId,
          kind: "stripe_checkout_session_completed",
          detail: {
            session_id: session.id,
            customer: session.customer,
            subscription: session.subscription,
            payment_status: session.payment_status,
          },
        });
      }
      break;
    }
    case "invoice.finalized":
    case "invoice.paid":
    case "invoice.payment_failed": {
      const invoice = event.data.object as Stripe.Invoice;
      const checkoutId = invoice.metadata?.checkout_id;
      if (checkoutId && invoice.metadata?.entity === RTFCT_CONNECT_ENTITY) {
        await recordConnectEvent({
          checkoutId,
          kind: `stripe_${event.type.replace(".", "_")}`,
          detail: {
            invoice_id: invoice.id,
            customer: invoice.customer,
            status: invoice.status,
            hosted_invoice_url: invoice.hosted_invoice_url,
          },
        });
      }
      break;
    }
    default:
      break;
  }

  return NextResponse.json({ received: true });
}
