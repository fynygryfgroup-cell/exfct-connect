import type Stripe from "stripe";
import { automaticTaxOn, getStripeClient } from "@/lib/stripe";
import { destinationFor } from "@/lib/stripe-connect";
import { getStripeEntity } from "@/lib/stripe-entities";
import type { OnboardingDeal } from "@/lib/onboarding-store";

/** EXFCT deals are sold by CIVITAS GROUP LLC; funds route to its one connected account, tagged product_line exfct. */
const DEAL_ENTITY = "rtfct";
const NET_DAYS = 30;

export type PlanCheck =
  | { configured: false }
  | { configured: true; ok: true }
  | { configured: true; ok: false; error: "plan_not_billable" | "plan_price_mismatch" | "stripe_unreachable" };

async function activePrice(stripe: Stripe, lookupKey: string): Promise<Stripe.Price | null> {
  const list = await stripe.prices.list({ lookup_keys: [lookupKey], active: true, limit: 1 });
  return list.data[0] ?? null;
}

/**
 * Asserts the plan is billable in Stripe at the rtfct.net price *before* a
 * contract goes out, so a signed deal can never be uninvoiceable or invoiced
 * at a price nobody agreed to. Prices come from scripts/stripe-sync-catalog.mjs.
 */
export async function verifyStripePlan(planCode: string, amountCents: number): Promise<PlanCheck> {
  const stripe = getStripeClient();
  if (!stripe) return { configured: false };
  try {
    const price = await activePrice(stripe, planCode);
    if (!price?.recurring) return { configured: true, ok: false, error: "plan_not_billable" };
    if (price.unit_amount !== amountCents) return { configured: true, ok: false, error: "plan_price_mismatch" };
    return { configured: true, ok: true };
  } catch {
    return { configured: true, ok: false, error: "stripe_unreachable" };
  }
}

export type PromotionCheck =
  | { configured: false }
  | { configured: true; ok: true; id: string }
  | { configured: true; ok: false; error: "promotion_code_invalid" | "stripe_unreachable" };

/** Resolves a customer-entered Stripe promotion code to its id; only active, unexpired codes pass. */
export async function resolvePromotionCode(code: string): Promise<PromotionCheck> {
  const stripe = getStripeClient();
  if (!stripe) return { configured: false };
  try {
    const list = await stripe.promotionCodes.list({ code, active: true, limit: 1 });
    const promo = list.data[0];
    const expired = promo?.expires_at ? promo.expires_at * 1000 < Date.now() : false;
    const used = promo?.max_redemptions ? promo.times_redeemed >= promo.max_redemptions : false;
    return promo && !expired && !used ? { configured: true, ok: true, id: promo.id } : { configured: true, ok: false, error: "promotion_code_invalid" };
  } catch {
    return { configured: true, ok: false, error: "stripe_unreachable" };
  }
}

/** Promotion code id the order was placed with, kept in the deal's options. */
export function dealPromotionCodeId(optionsJson: string | null | undefined): string | null {
  try {
    const id = (JSON.parse(optionsJson || "{}") as { promotionCodeId?: unknown }).promotionCodeId;
    return typeof id === "string" && /^promo_[A-Za-z0-9]+$/.test(id) ? id : null;
  } catch {
    return null;
  }
}

/** Add-on price lookup keys (other than TRIBUNAL) stored on the deal when it was opened. */
export function dealAddOnCodes(optionsJson: string | null | undefined): string[] {
  try {
    const addons = (JSON.parse(optionsJson || "{}") as { addons?: unknown }).addons;
    if (!Array.isArray(addons)) return [];
    return addons
      .map((a) => (a as { code?: unknown })?.code)
      .filter((c): c is string => typeof c === "string" && /^[a-z][a-z-]*-(monthly|yearly)$/.test(c));
  } catch {
    return [];
  }
}

export type DealSubscriptionResult =
  | { configured: false }
  | { configured: true; ok: false; error: string }
  | { configured: true; ok: true; customerId: string; subscriptionId: string };

/**
 * Called once the agreement is executed: Stripe customer plus one subscription
 * (plan, TRIBUNAL and any other add-ons as items) invoiced net 30, payable by card,
 * ACH debit or bank transfer on the hosted invoice page. Idempotency keys are
 * derived from the deal id, so a retried sweep returns the same objects.
 */
export async function createDealSubscription(deal: OnboardingDeal): Promise<DealSubscriptionResult> {
  const stripe = getStripeClient();
  if (!stripe) return { configured: false };
  const entity = getStripeEntity(DEAL_ENTITY);
  if (!entity) return { configured: true, ok: false, error: "unknown_entity" };
  try {
    const codes = [deal.planCode, ...(deal.tribunal ? [deal.tribunal] : []), ...dealAddOnCodes(deal.optionsJson)];
    const prices: Stripe.Price[] = [];
    for (const code of codes) {
      const price = await activePrice(stripe, code);
      if (!price?.recurring) return { configured: true, ok: false, error: `plan_not_billable:${code}` };
      prices.push(price);
    }
    const dest = await destinationFor(entity);
    if (!dest.ok) return { configured: true, ok: false, error: dest.error };
    const promotionCode = dealPromotionCodeId(deal.optionsJson);
    const meta = { deal_id: deal.id, entity: entity.key, plan_code: deal.planCode, ...(entity.productLine ? { product_line: entity.productLine } : {}) };
    const customer = await stripe.customers.create(
      { email: deal.contactEmail, name: deal.company, metadata: { deal_id: deal.id } },
      { idempotencyKey: `deal-${deal.id}-customer` },
    );
    const subParams: Stripe.SubscriptionCreateParams = {
        customer: customer.id,
        items: prices.map((p) => ({ price: p.id })),
        collection_method: "send_invoice",
        days_until_due: NET_DAYS,
        automatic_tax: { enabled: automaticTaxOn() },
        payment_settings: { payment_method_types: ["card", "us_bank_account"] },
        metadata: meta,
        ...(promotionCode ? { discounts: [{ promotion_code: promotionCode }] } : {}),
        ...(dest.destination ? { transfer_data: { destination: dest.destination } } : {}),
      };
    const sub = await stripe.subscriptions.create(subParams, {
      idempotencyKey: `deal-${deal.id}-subscription-${await paramsDigest(subParams)}`,
    });
    return { configured: true, ok: true, customerId: customer.id, subscriptionId: sub.id };
  } catch (err) {
    return { configured: true, ok: false, error: err instanceof Error ? err.message.slice(0, 160) : "stripe_error" };
  }
}

/** Short digest of request params, so a retry with changed params doesn't replay a stored Stripe failure. */
async function paramsDigest(params: unknown): Promise<string> {
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(JSON.stringify(params)));
  return Array.from(new Uint8Array(bytes).slice(0, 6), (b) => b.toString(16).padStart(2, "0")).join("");
}

/** Hosted page for the deal's open invoice; a still-draft first invoice is finalized so it can be paid now. */
export async function dealInvoiceUrl(subscriptionId: string): Promise<{ ok: true; url: string } | { ok: false; error: string }> {
  const stripe = getStripeClient();
  if (!stripe) return { ok: false, error: "stripe_not_configured" };
  const sub = await stripe.subscriptions.retrieve(subscriptionId, { expand: ["latest_invoice"] });
  let invoice = sub.latest_invoice as Stripe.Invoice | null;
  if (!invoice?.id) return { ok: false, error: "no_invoice" };
  if (invoice.status === "draft") invoice = await stripe.invoices.finalizeInvoice(invoice.id, {}, { idempotencyKey: `finalize-${invoice.id}` });
  if (invoice.status === "paid") return { ok: false, error: "already_paid" };
  return invoice.hosted_invoice_url ? { ok: true, url: invoice.hosted_invoice_url } : { ok: false, error: "no_hosted_invoice" };
}

export type DealPaymentSession =
  | { ok: true; clientSecret: string; url: string | null; amountDue: number }
  | { ok: false; error: string };

/** Client secret of the open first invoice's PaymentIntent, for paying it in the embedded Payment Element. */
export async function dealPaymentSession(subscriptionId: string): Promise<DealPaymentSession> {
  const stripe = getStripeClient();
  if (!stripe) return { ok: false, error: "stripe_not_configured" };
  const sub = await stripe.subscriptions.retrieve(subscriptionId, { expand: ["latest_invoice.payment_intent"] });
  let invoice = sub.latest_invoice as Stripe.Invoice | null;
  if (!invoice?.id) return { ok: false, error: "no_invoice" };
  if (invoice.status === "draft") {
    invoice = await stripe.invoices.finalizeInvoice(invoice.id, { expand: ["payment_intent"] }, { idempotencyKey: `finalize-${invoice.id}` });
  }
  if (invoice.status === "paid") return { ok: false, error: "already_paid" };
  let intent = invoice.payment_intent;
  if (typeof intent === "string") intent = await stripe.paymentIntents.retrieve(intent);
  if (!intent?.client_secret) return { ok: false, error: "no_payment_intent" };
  return { ok: true, clientSecret: intent.client_secret, url: invoice.hosted_invoice_url ?? null, amountDue: invoice.amount_due };
}
