import type Stripe from "stripe";
import { capturePayment } from "@/lib/onboarding-advance";
import { completeRegistryPayment } from "@/lib/registry-payment";
import { transfersStatus } from "@/lib/stripe-connect";
import { claimStripeEvent, releaseStripeEvent, setStripeEventOutcome, updateConnectedAccountStatus, upsertSubscription } from "@/lib/stripe-store";

type Handled = { duplicate?: true; outcome: string; captured?: boolean };

function objectId(event: Stripe.Event): string | null {
  const id = (event.data.object as { id?: unknown }).id;
  return typeof id === "string" ? id : null;
}

function idOf(v: string | { id: string } | null | undefined): string | null {
  return typeof v === "string" ? v : (v?.id ?? null);
}

async function onSubscription(sub: Stripe.Subscription): Promise<string> {
  const item = sub.items?.data?.[0];
  await upsertSubscription({
    id: sub.id,
    customerId: idOf(sub.customer) ?? "",
    entityKey: sub.metadata?.entity ?? null,
    priceLookupKey: item?.price?.lookup_key ?? sub.metadata?.lookup_key ?? null,
    status: sub.status,
    currentPeriodEnd: sub.current_period_end ? new Date(sub.current_period_end * 1000).toISOString() : null,
    cancelAtPeriodEnd: Boolean(sub.cancel_at_period_end),
  });
  return `subscription_${sub.status}`;
}

/**
 * account.updated arrives as a v1 snapshot. v2 recipient accounts carry their
 * transfer capability under configuration.recipient, so it is read from v2 when
 * the snapshot has none.
 */
async function onAccount(account: Stripe.Account): Promise<string> {
  const status = account.capabilities?.transfers ?? (await transfersStatus(account.id));
  const known = await updateConnectedAccountStatus(account.id, status, Boolean(account.details_submitted));
  return known ? `account_transfers_${status}` : "account_unknown";
}

/**
 * Every verified webhook event lands here. The event id is claimed first, so a
 * redelivery is acknowledged without running its side effects again; a failed
 * handling releases the claim so Stripe's retry runs it again.
 */
export async function handleStripeEvent(event: Stripe.Event): Promise<Handled> {
  const fresh = await claimStripeEvent(event.id, event.type, objectId(event), event.account ?? null);
  if (!fresh) return { duplicate: true, outcome: "duplicate" };
  let handled: Handled;
  try {
    handled = await runStripeEvent(event);
  } catch (e) {
    await releaseStripeEvent(event.id);
    throw e;
  }
  await setStripeEventOutcome(event.id, handled.outcome);
  return handled;
}

async function runStripeEvent(event: Stripe.Event): Promise<Handled> {
  let outcome = "ignored";
  let captured: boolean | undefined;
  switch (event.type) {
    case "checkout.session.completed":
    case "checkout.session.async_payment_succeeded": {
      const s = event.data.object as Stripe.Checkout.Session;
      const registryOrder = s.metadata?.registry_order_id;
      if (registryOrder) {
        captured = s.payment_status === "paid" && (await completeRegistryPayment(registryOrder, String(s.subscription ?? s.id)));
        outcome = s.payment_status !== "paid" ? `checkout_${s.payment_status}` : captured ? "registry_order_paid" : "registry_order_already_paid";
        break;
      }
      const dealId = s.metadata?.deal_id ?? (s.mode === "payment" ? s.client_reference_id : null) ?? "";
      if (dealId && s.payment_status === "paid") {
        captured = await capturePayment(dealId, "stripe", String(s.payment_intent ?? s.id));
        outcome = captured ? "deal_payment_captured" : "deal_already_captured";
      } else {
        outcome = s.mode === "subscription" ? "subscription_checkout_completed" : `checkout_${s.payment_status}`;
      }
      break;
    }
    case "invoice.paid": {
      const inv = event.data.object as Stripe.Invoice;
      // Deal subscriptions carry deal_id on the subscription; Stripe copies it to the invoice's
      // subscription_details (top level before API 2025-03-31, under `parent` from then on).
      const parent = (inv as { parent?: { subscription_details?: { metadata?: Record<string, string> } | null } | null }).parent;
      const dealId =
        inv.metadata?.deal_id ?? inv.subscription_details?.metadata?.deal_id ?? parent?.subscription_details?.metadata?.deal_id ?? "";
      if (dealId) captured = await capturePayment(dealId, "stripe", inv.id ?? "stripe-invoice");
      outcome = dealId ? (captured ? "deal_payment_captured" : "deal_already_captured") : "invoice_paid";
      break;
    }
    case "invoice.payment_failed":
      outcome = "invoice_payment_failed";
      break;
    case "customer.subscription.created":
    case "customer.subscription.updated":
    case "customer.subscription.deleted":
    case "customer.subscription.paused":
    case "customer.subscription.resumed":
    case "customer.subscription.trial_will_end":
      outcome = await onSubscription(event.data.object as Stripe.Subscription);
      break;
    case "account.updated":
      outcome = await onAccount(event.data.object as Stripe.Account);
      break;
  }
  return { outcome, ...(captured === undefined ? {} : { captured }) };
}
