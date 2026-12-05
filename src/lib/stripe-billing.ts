import type Stripe from "stripe";
import { automaticTaxOn, getStripeClient, platformFeePercent } from "@/lib/stripe";
import { destinationFor } from "@/lib/stripe-connect";
import { TAX_CODES, type StripeEntity } from "@/lib/stripe-entities";

type Fail = { ok: false; status: number; error: string };

/** Prices are synced from rtfct.net (scripts/stripe-sync-catalog.mjs); Connect only ever looks them up by plan code. */
async function priceByLookupKey(stripe: Stripe, lookupKey: string): Promise<Stripe.Price | null> {
  const list = await stripe.prices.list({ lookup_keys: [lookupKey], active: true, expand: ["data.product"], limit: 1 });
  return list.data[0] ?? null;
}

/**
 * Hosted Checkout for a self-serve subscription, as a destination charge to the
 * subsidiary that delivers it. The price's product must belong to that entity.
 */
export async function subscriptionCheckout(input: {
  entity: StripeEntity;
  lookupKey: string;
  email: string;
  origin: string;
  clientReferenceId?: string | undefined;
  /** Extra metadata on the session and the subscription, e.g. the storefront's order id. */
  metadata?: Record<string, string> | undefined;
  successUrl?: string | undefined;
  cancelUrl?: string | undefined;
}): Promise<{ ok: true; url: string; sessionId: string } | Fail> {
  const stripe = getStripeClient();
  if (!stripe) return { ok: false, status: 503, error: "stripe_not_configured" };
  const price = await priceByLookupKey(stripe, input.lookupKey);
  if (!price?.recurring) return { ok: false, status: 404, error: "price_not_found" };
  const product = price.product as Stripe.Product;
  if (product.metadata?.entity !== input.entity.key) return { ok: false, status: 409, error: "price_entity_mismatch" };
  const dest = await destinationFor(input.entity);
  if (!dest.ok) return { ok: false, status: 409, error: dest.error };
  const fee = dest.destination ? platformFeePercent() : undefined;
  const meta = { ...input.metadata, entity: input.entity.key, lookup_key: input.lookupKey };
  const session = await stripe.checkout.sessions.create({
    mode: "subscription",
    customer_email: input.email,
    ...(input.clientReferenceId ? { client_reference_id: input.clientReferenceId } : {}),
    line_items: [{ price: price.id, quantity: 1 }],
    automatic_tax: { enabled: automaticTaxOn() },
    // Business tax ID required wherever Checkout supports one (not US), so cross-border B2B sales reverse-charge.
    tax_id_collection: { enabled: true, required: "if_supported" },
    billing_address_collection: "required",
    metadata: meta,
    subscription_data: {
      metadata: meta,
      ...(dest.destination ? { transfer_data: { destination: dest.destination } } : {}),
      ...(fee ? { application_fee_percent: fee } : {}),
    },
    success_url: input.successUrl ?? `${input.origin}/?checkout=success&session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: input.cancelUrl ?? `${input.origin}/?checkout=cancelled`,
  });
  return session.url ? { ok: true, url: session.url, sessionId: session.id } : { ok: false, status: 502, error: "stripe_session_missing_url" };
}

export type RetainerLine = { description: string; amountCents: number };

/**
 * Consulting retainer: an API-created, auto-advancing send_invoice invoice
 * (hosted invoice page; card, ACH debit or bank transfer), taxed as consulting
 * and paid through to the delivering subsidiary.
 */
export async function retainerInvoice(input: {
  entity: StripeEntity;
  email: string;
  name: string;
  lines: RetainerLine[];
  daysUntilDue: number;
  reference: string;
}): Promise<{ ok: true; invoiceId: string; hostedUrl: string | null } | Fail> {
  const stripe = getStripeClient();
  if (!stripe) return { ok: false, status: 503, error: "stripe_not_configured" };
  if (!input.lines.length || input.lines.some((l) => !(l.amountCents > 0))) return { ok: false, status: 400, error: "invalid_lines" };
  const dest = await destinationFor(input.entity);
  if (!dest.ok) return { ok: false, status: 409, error: dest.error };
  const idem = `retainer-${input.entity.key}-${input.reference}`;
  const found = await stripe.customers.search({ query: `email:'${input.email.replace(/'/g, "")}'`, limit: 1 });
  const customer = found.data[0] ?? (await stripe.customers.create({ email: input.email, name: input.name }, { idempotencyKey: `${idem}-customer` }));
  const meta = { entity: input.entity.key, reference: input.reference };
  const invoice = await stripe.invoices.create(
    {
      customer: customer.id,
      collection_method: "send_invoice",
      days_until_due: input.daysUntilDue,
      auto_advance: true,
      pending_invoice_items_behavior: "exclude",
      automatic_tax: { enabled: automaticTaxOn() },
      payment_settings: { payment_method_types: ["card", "us_bank_account", "customer_balance"] },
      metadata: meta,
      ...(dest.destination ? { transfer_data: { destination: dest.destination } } : {}),
    },
    { idempotencyKey: `${idem}-invoice` },
  );
  for (const [i, line] of input.lines.entries()) {
    await stripe.invoiceItems.create(
      { customer: customer.id, invoice: invoice.id, currency: "usd", amount: line.amountCents, description: line.description, tax_code: TAX_CODES.consulting, tax_behavior: "exclusive" },
      { idempotencyKey: `${idem}-line-${i}` },
    );
  }
  const finalized = await stripe.invoices.finalizeInvoice(invoice.id!, {}, { idempotencyKey: `${idem}-finalize` });
  return { ok: true, invoiceId: finalized.id!, hostedUrl: finalized.hosted_invoice_url ?? null };
}

/** Customer Portal: plan changes, payment methods, invoices and cancellation. */
export async function portalSession(customerId: string, returnUrl: string): Promise<{ ok: true; url: string } | Fail> {
  const stripe = getStripeClient();
  if (!stripe) return { ok: false, status: 503, error: "stripe_not_configured" };
  const s = await stripe.billingPortal.sessions.create({ customer: customerId, return_url: returnUrl });
  return { ok: true, url: s.url };
}
