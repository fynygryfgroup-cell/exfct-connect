import type Stripe from "stripe";
import { notifyLifecycle, type LifecycleEvent } from "@/lib/notify";
import { getDeal } from "@/lib/onboarding-store";
import { getStripeClient } from "@/lib/stripe";

const DAY_MS = 86_400_000;
const day = (ms: number) => new Date(ms).toISOString().slice(0, 10);
const money = (cents: number, currency: string) =>
  `${currency.toUpperCase()} ${(cents / 100).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const https = (u: string | null | undefined) => (u && u.startsWith("https://") ? u : "");

/** Deal id Stripe carries on a deal invoice (top level before API 2025-03-31, under `parent` from then on). */
export function invoiceDealId(inv: Stripe.Invoice): string {
  const parent = (inv as { parent?: { subscription_details?: { metadata?: Record<string, string> } | null } | null }).parent;
  return inv.metadata?.deal_id ?? inv.subscription_details?.metadata?.deal_id ?? parent?.subscription_details?.metadata?.deal_id ?? "";
}

async function send(event: LifecycleEvent, template: string, dealId: string, fields: Record<string, string>): Promise<string> {
  const deal = dealId ? await getDeal(dealId) : null;
  if (!deal) return "no_deal";
  const ok = await notifyLifecycle({
    event, template, dealId: deal.id, company: deal.company, contactName: deal.contactName, contactEmail: deal.contactEmail, planCode: deal.planCode, fields,
  });
  return ok ? "sent" : "not_sent";
}

/** Tax on the invoice: `tax` before API 2025-03-31 (Basil), the sum of `total_taxes` from then on. */
function invoiceTax(inv: Stripe.Invoice): number {
  const totals = (inv as { total_taxes?: { amount: number }[] | null }).total_taxes;
  return inv.tax ?? (totals ?? []).reduce((sum, t) => sum + (t.amount ?? 0), 0);
}

/** Service period paid for: the line items' period (the invoice's own period is the usage-collection window). */
function servicePeriod(inv: Stripe.Invoice): string {
  const periods = (inv.lines?.data ?? []).map((l) => l.period).filter((p) => p?.start && p?.end);
  if (!periods.length) return "";
  const start = Math.min(...periods.map((p) => p.start));
  const end = Math.max(...periods.map((p) => p.end));
  return `${day(start * 1000)} to ${day(end * 1000)}`;
}

/** invoice.finalized on a send_invoice invoice: the branded invoice email replaces Stripe's own. */
export function mailInvoiceIssued(inv: Stripe.Invoice): Promise<string> {
  if (inv.collection_method !== "send_invoice") return Promise.resolve("not_send_invoice");
  return send("invoice_created", "payment-confirmation", invoiceDealId(inv), {
    status: "invoice-issued",
    "invoice-id": inv.number ?? inv.id ?? "",
    amount: money(inv.amount_due, inv.currency),
    "invoice-url": https(inv.hosted_invoice_url),
  });
}

/** invoice.paid: receipt (payment-settled). */
export function mailPaymentSettled(inv: Stripe.Invoice): Promise<string> {
  const paidAt = inv.status_transitions?.paid_at;
  const tax = invoiceTax(inv);
  return send("payment_settled", "payment-settled", invoiceDealId(inv), {
    "amount-paid": money(inv.amount_paid, inv.currency),
    "invoice-id": inv.number ?? inv.id ?? "",
    tax: tax ? money(tax, inv.currency) : "",
    "paid-at": paidAt ? day(paidAt * 1000) : "",
    period: servicePeriod(inv),
    "receipt-url": https(inv.hosted_invoice_url),
  });
}

/**
 * invoice.overdue: notice under MSA 4.4, which allows suspension of an account 30 days
 * or more overdue after at least 10 days' notice; the earliest date honours both.
 */
export function mailInvoiceOverdue(inv: Stripe.Invoice, now = Date.now()): Promise<string> {
  const due = inv.due_date ? inv.due_date * 1000 : now;
  return send("invoice_overdue", "suspension-notice", invoiceDealId(inv), {
    "invoice-id": inv.number ?? inv.id ?? "",
    "amount-due": money(inv.amount_remaining, inv.currency),
    "due-date": day(due),
    "suspend-after": day(Math.max(now + 10 * DAY_MS, due + 30 * DAY_MS)),
    "invoice-url": https(inv.hosted_invoice_url),
  });
}

/** customer.subscription.deleted: the 90-day export window of Schedule A 5.1. */
export function mailSubscriptionEnded(sub: Stripe.Subscription, now = Date.now()): Promise<string> {
  const ended = (sub.ended_at ?? sub.canceled_at ?? 0) * 1000 || now;
  return send("subscription_ended", "export-window", sub.metadata?.deal_id ?? "", {
    "ended-at": day(ended),
    "export-until": day(ended + 90 * DAY_MS),
  });
}

/**
 * billing.alert.triggered: alerts are created per meter in Stripe; an alert whose title
 * contains "suspension" is the suspension threshold, any other is the warning threshold.
 */
export async function mailUsageThreshold(t: Stripe.Billing.AlertTriggered): Promise<string> {
  const stripe = getStripeClient();
  const customer = stripe && t.customer ? await stripe.customers.retrieve(t.customer) : null;
  const dealId = customer && !customer.deleted ? (customer.metadata?.deal_id ?? "") : "";
  const meter = t.alert.usage_threshold?.meter;
  const meterName = (typeof meter === "object" ? meter?.display_name : "") || t.alert.title || "metered usage";
  return send("usage_threshold", "usage-threshold", dealId, {
    level: /suspension/i.test(t.alert.title) ? "suspension" : "warning",
    meter: meterName,
    usage: t.value.toLocaleString("en-US"),
    threshold: t.alert.usage_threshold ? t.alert.usage_threshold.gte.toLocaleString("en-US") : "",
  });
}

const METER_NAMES: Record<string, string> = { requests: "Clearance requests", tokens: "Ingested tokens", registry: "Regulation Registry lookups" };

/** A Clearance usage alert (80 / 100 / 150 % of a monthly limit). 150 % starts the 30-day overage notice. */
export function mailClearanceUsage(dealId: string, a: { meter: string; threshold: number; used: number; limit: number }): Promise<string> {
  return send("usage_threshold", "usage-threshold", dealId, {
    level: a.threshold >= 150 ? "suspension" : "warning",
    meter: METER_NAMES[a.meter] ?? a.meter,
    usage: a.used.toLocaleString("en-US"),
    threshold: Math.round((a.limit * a.threshold) / 100).toLocaleString("en-US"),
  });
}
