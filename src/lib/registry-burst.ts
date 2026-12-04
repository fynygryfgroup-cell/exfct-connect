/**
 * Enterprise burst: a Business subscriber moves to Enterprise ($4,000 a month by card, month to
 * month) and back to Business ($499) without a new order. Stripe holds the price; the Registry
 * key's tier follows it (syncRegistryTier, from the subscription webhook).
 *
 * Start: the subscription's price becomes the burst price now, a full month is charged at once
 *        (no proration), and the charge must succeed or nothing changes.
 * End:   a subscription schedule keeps the burst to the end of the paid month, then Business.
 */
import type Stripe from "stripe";
import { getStripeClient } from "@/lib/stripe";
import { ENTERPRISE_BURST_LOOKUP_KEY } from "@/lib/registry-enterprise";
import { recordBurst } from "@/lib/registry-card-billing";
import { BUSINESS_LOOKUP_KEY, getRegistryOrder, registryApi, type RegistryOrder } from "@/lib/registry-orders";

export type BurstState = { eligible: boolean; bursting: boolean; endsAt: string | null };
export type BurstResult = { ok: true; state: BurstState } | { ok: false; status: number; error: string };

const NONE: BurstState = { eligible: false, bursting: false, endsAt: null };

export function burstSubscriptionId(o: RegistryOrder): string | null {
  return o.plan === "business" && o.state === "paid" && o.paymentRef?.startsWith("sub_") ? o.paymentRef : null;
}

async function priceId(stripe: Stripe, lookupKey: string): Promise<string | null> {
  const list = await stripe.prices.list({ lookup_keys: [lookupKey], active: true, limit: 1 });
  return list.data[0]?.id ?? null;
}

export async function setRegistryTier(orderId: string, tier: "business" | "enterprise", fetchImpl: typeof fetch = fetch): Promise<boolean> {
  const token = process.env.REGISTRY_PROVISION_TOKEN?.trim();
  if (!token) return false;
  try {
    const res = await fetchImpl(`${registryApi()}/v1/provision/keys/tier`, {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
      body: JSON.stringify({ billing_ref: orderId, tier }),
    });
    await res.body?.cancel();
    return res.ok;
  } catch {
    return false;
  }
}

function stateOf(sub: Stripe.Subscription): BurstState {
  const bursting = sub.items.data[0]?.price?.lookup_key === ENTERPRISE_BURST_LOOKUP_KEY;
  const scheduled = Boolean(sub.schedule);
  const end = sub.current_period_end ? new Date(sub.current_period_end * 1000).toISOString() : null;
  return {
    eligible: sub.status === "active" && !sub.cancel_at_period_end && !scheduled,
    bursting,
    endsAt: bursting && scheduled ? end : null,
  };
}

async function load(o: RegistryOrder): Promise<{ stripe: Stripe; sub: Stripe.Subscription } | null> {
  const id = burstSubscriptionId(o);
  const stripe = getStripeClient();
  if (!id || !stripe) return null;
  return { stripe, sub: await stripe.subscriptions.retrieve(id) };
}

export async function burstState(o: RegistryOrder): Promise<BurstState> {
  const got = await load(o);
  return got ? stateOf(got.sub) : NONE;
}

export async function startBurst(o: RegistryOrder): Promise<BurstResult> {
  const got = await load(o);
  if (!got) return { ok: false, status: 409, error: "not_a_business_subscription" };
  const { stripe, sub } = got;
  const state = stateOf(sub);
  if (state.bursting) return { ok: false, status: 409, error: "already_bursting" };
  if (!state.eligible) return { ok: false, status: 409, error: "subscription_not_active" };
  const burst = await priceId(stripe, ENTERPRISE_BURST_LOOKUP_KEY);
  const item = sub.items.data[0];
  if (!burst || !item) return { ok: false, status: 503, error: "burst_price_missing" };
  let updated: Stripe.Subscription;
  try {
    updated = await stripe.subscriptions.update(
      sub.id,
      {
        items: [{ id: item.id, price: burst }],
        proration_behavior: "none",
        billing_cycle_anchor: "now",
        payment_behavior: "error_if_incomplete",
      },
      { idempotencyKey: `registry-burst-start:${o.id}:${sub.current_period_start}` },
    );
  } catch (err) {
    return { ok: false, status: 402, error: (err as { code?: string }).code ?? "payment_failed" };
  }
  await recordBurst(o.id, updated);
  await setRegistryTier(o.id, "enterprise");
  return { ok: true, state: stateOf(updated) };
}

export async function endBurst(o: RegistryOrder): Promise<BurstResult> {
  const got = await load(o);
  if (!got) return { ok: false, status: 409, error: "not_a_business_subscription" };
  const { stripe, sub } = got;
  const state = stateOf(sub);
  if (!state.bursting) return { ok: false, status: 409, error: "not_bursting" };
  if (sub.schedule) return { ok: true, state };
  const business = await priceId(stripe, BUSINESS_LOOKUP_KEY);
  if (!business) return { ok: false, status: 503, error: "business_price_missing" };
  const schedule = await stripe.subscriptionSchedules.create({ from_subscription: sub.id }, { idempotencyKey: `registry-burst-end:${o.id}:${sub.current_period_start}` });
  const now = schedule.phases[0];
  if (!now) return { ok: false, status: 502, error: "schedule_without_phase" };
  // Phases replace the subscription's terms, so the destination charge and platform fee carry over.
  const carry = {
    ...(now.transfer_data ? { transfer_data: { destination: typeof now.transfer_data.destination === "string" ? now.transfer_data.destination : now.transfer_data.destination.id } } : {}),
    ...(now.application_fee_percent ? { application_fee_percent: now.application_fee_percent } : {}),
    metadata: sub.metadata,
  };
  await stripe.subscriptionSchedules.update(schedule.id, {
    end_behavior: "release",
    phases: [
      { ...carry, items: [{ price: now.items[0] ? (typeof now.items[0].price === "string" ? now.items[0].price : now.items[0].price.id) : "", quantity: 1 }], start_date: now.start_date, end_date: sub.current_period_end, proration_behavior: "none" },
      { ...carry, items: [{ price: business, quantity: 1 }], proration_behavior: "none", billing_cycle_anchor: "phase_start" },
    ],
  });
  return { ok: true, state: { eligible: false, bursting: true, endsAt: new Date(sub.current_period_end * 1000).toISOString() } };
}

/** Subscription webhook: a Registry Business order's keys follow the price Stripe is billing. */
export async function syncRegistryTier(sub: Stripe.Subscription): Promise<string | null> {
  const orderId = sub.metadata?.registry_order_id;
  if (!orderId) return null;
  const order = await getRegistryOrder(orderId);
  if (!order || order.plan !== "business" || !order.keyId) return null;
  const tier = sub.items.data[0]?.price?.lookup_key === ENTERPRISE_BURST_LOOKUP_KEY ? "enterprise" : "business";
  if (tier === "enterprise") await recordBurst(orderId, sub);
  return (await setRegistryTier(orderId, tier)) ? `registry_tier_${tier}` : "registry_tier_failed";
}
