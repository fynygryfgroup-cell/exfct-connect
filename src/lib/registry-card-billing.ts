/**
 * Registry card plans (Business, monthly Enterprise, Enterprise bursts) are billed by Stripe on the
 * FYNYGRYF GROUP LLC platform. Two things Stripe does not do on its own:
 *
 * Overage: after each UTC month, the order's requests above quota are charged as a separate Stripe
 *          invoice on the subscription's card (Business $7.50 per started 1,000 up to the 250,000 cap;
 *          Enterprise, including a Business month touched by a burst, $5 per started 1,000).
 * Holds:   a failed card payment holds the order's keys (the Registry answers 402) until every
 *          attempted Registry invoice on the customer is paid.
 *
 * Annual Enterprise pays by Mercury invoice instead (registry-billing.ts). All decisions are made here;
 * n8n only calls the billing run.
 */
import type Stripe from "stripe";
import { prisma } from "@/lib/prisma";
import { getStripeClient } from "@/lib/stripe";
import { ENTERPRISE, isoDay } from "@/lib/registry-enterprise";
import { usageFor } from "@/lib/registry-billing";
import { paidCardOrders, registryApi, type RegistryOrder } from "@/lib/registry-orders";

export const BUSINESS = { quota: 50_000, cap: 250_000, overageCentsPer1000: 750 } as const;
export type OverageRule = "business" | "enterprise";
export type CardBillingReport = { charged: number; months: number; errors: string[] };

export function cardOverage(rule: OverageRule, requests: number): { units: number; cents: number; quota: number } {
  const quota = rule === "business" ? BUSINESS.quota : ENTERPRISE.quota;
  const billable = rule === "business" ? Math.min(requests, BUSINESS.cap) : requests;
  const units = Math.ceil(Math.max(0, billable - quota) / 1000);
  return { units, cents: units * (rule === "business" ? BUSINESS.overageCentsPer1000 : ENTERPRISE.overageCentsPer1000), quota };
}

const monthOf = (date: string): string => date.slice(0, 7);
const nextMonth = (month: string): string => {
  const [y = 0, m = 0] = month.split("-").map(Number);
  return m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, "0")}`;
};
const idOf = (v: string | { id: string } | null | undefined): string | null => (typeof v === "string" ? v : (v?.id ?? null));

async function ensureCardTables(): Promise<void> {
  await prisma.$executeRawUnsafe(`CREATE TABLE IF NOT EXISTS registry_card_overage (
    order_id TEXT NOT NULL, month TEXT NOT NULL, rule TEXT NOT NULL, requests INTEGER NOT NULL,
    units INTEGER NOT NULL, amount_cents INTEGER NOT NULL, stripe_invoice_id TEXT, created_at TEXT NOT NULL,
    PRIMARY KEY (order_id, month))`);
  await prisma.$executeRawUnsafe(`CREATE TABLE IF NOT EXISTS registry_bursts (
    order_id TEXT NOT NULL, period_start TEXT NOT NULL, period_end TEXT NOT NULL,
    PRIMARY KEY (order_id, period_start))`);
}

/** A paid burst period, kept so the month's overage is rated as Enterprise. */
export async function recordBurst(orderId: string, sub: Stripe.Subscription): Promise<void> {
  if (!sub.current_period_start || !sub.current_period_end) return;
  await ensureCardTables();
  const start = new Date(sub.current_period_start * 1000).toISOString();
  const end = new Date(sub.current_period_end * 1000).toISOString();
  await prisma.$executeRaw`INSERT OR IGNORE INTO registry_bursts (order_id, period_start, period_end) VALUES (${orderId}, ${start}, ${end})`;
}

async function ruleFor(o: RegistryOrder, month: string): Promise<OverageRule> {
  if (o.plan === "enterprise") return "enterprise";
  const from = `${month}-01T00:00:00.000Z`;
  const to = `${nextMonth(month)}-01T00:00:00.000Z`;
  const rows = await prisma.$queryRaw<{ n: number }[]>`SELECT COUNT(*) AS n FROM registry_bursts WHERE order_id = ${o.id} AND period_start < ${to} AND period_end > ${from}`;
  return Number(rows[0]?.n ?? 0) > 0 ? "enterprise" : "business";
}

/** One invoice per order and month; the search guard keeps a retry after Stripe's 24-hour idempotency window from billing twice. */
async function chargeOverage(stripe: Stripe, o: RegistryOrder, month: string, units: number, cents: number, quota: number): Promise<string> {
  const found = await stripe.invoices.search({ query: `metadata['registry_order_id']:'${o.id}' AND metadata['registry_overage_month']:'${month}'`, limit: 1 });
  const existing = found.data[0];
  if (existing && existing.status !== "draft") return existing.id ?? "";
  const sub = await stripe.subscriptions.retrieve(o.paymentRef ?? "");
  const customer = idOf(sub.customer) ?? "";
  const card = idOf(sub.default_payment_method as string | { id: string } | null);
  const metadata = { registry_order_id: o.id, registry_overage_month: month, entity: "regulation-registry", product_line: "regulation-registry" };
  const key = `registry-overage:${o.id}:${month}`;
  const inv =
    existing ??
    (await stripe.invoices.create(
      {
        customer,
        collection_method: "charge_automatically",
        // Finalized only below, once the item is on it: an empty invoice must never close the month.
        auto_advance: false,
        pending_invoice_items_behavior: "exclude",
        ...(card ? { default_payment_method: card } : {}),
        description: `Regulation Registry overage, ${month} (order ${o.id})`,
        metadata,
      },
      { idempotencyKey: `${key}:invoice` },
    ));
  if (!inv.lines?.data?.length) {
    await stripe.invoiceItems.create(
      {
        customer,
        invoice: inv.id,
        amount: cents,
        currency: "usd",
        description: `${units.toLocaleString("en-US")} x 1,000 requests above ${quota.toLocaleString("en-US")} in ${month}`,
        metadata,
      },
      { idempotencyKey: `${key}:item` },
    );
  }
  const final = await stripe.invoices.finalizeInvoice(inv.id ?? "", { auto_advance: true }, { idempotencyKey: `${key}:finalize` });
  // A decline arrives as invoice.payment_failed, which holds the keys.
  if (final.status === "open") await stripe.invoices.pay(final.id ?? "").catch(() => null);
  return final.id ?? "";
}

/** The scheduled run: bill each card order's finished months not yet billed (up to three a run). */
export async function runCardOverage(today = isoDay()): Promise<CardBillingReport> {
  const report: CardBillingReport = { charged: 0, months: 0, errors: [] };
  const stripe = getStripeClient();
  if (!stripe) return { ...report, errors: ["stripe_not_configured"] };
  await ensureCardTables();
  for (const o of await paidCardOrders()) {
    try {
      const done = new Set((await prisma.$queryRaw<{ month: string }[]>`SELECT month FROM registry_card_overage WHERE order_id = ${o.id}`).map((r) => r.month));
      for (let m = monthOf(o.paidAt ?? today), n = 0; m < monthOf(today) && n < 3; m = nextMonth(m)) {
        if (done.has(m)) continue;
        n++;
        const used = await usageFor(o.id, m);
        if (used === null) {
          report.errors.push(`${o.id}:usage:${m}`);
          break;
        }
        const rule = await ruleFor(o, m);
        const { units, cents, quota } = cardOverage(rule, used);
        const invoice = units ? await chargeOverage(stripe, o, m, units, cents, quota) : null;
        await prisma.$executeRaw`INSERT OR IGNORE INTO registry_card_overage (order_id, month, rule, requests, units, amount_cents, stripe_invoice_id, created_at)
          VALUES (${o.id}, ${m}, ${rule}, ${used}, ${units}, ${cents}, ${invoice}, ${new Date().toISOString()})`;
        report.months++;
        if (units) report.charged++;
      }
    } catch (err) {
      report.errors.push(`${o.id}:${err instanceof Error ? err.message : "failed"}`);
    }
  }
  return report;
}

export function registryOrderOf(inv: Stripe.Invoice): string | null {
  const parent = (inv as { parent?: { subscription_details?: { metadata?: Record<string, string> } } }).parent;
  return inv.metadata?.registry_order_id ?? inv.subscription_details?.metadata?.registry_order_id ?? parent?.subscription_details?.metadata?.registry_order_id ?? null;
}

export async function setRegistryHold(orderId: string, held: boolean, reason: string, fetchImpl: typeof fetch = fetch): Promise<boolean> {
  const token = process.env.REGISTRY_PROVISION_TOKEN?.trim();
  if (!token) return false;
  const res = await fetchImpl(`${registryApi()}/v1/provision/keys/hold`, {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
    body: JSON.stringify({ billing_ref: orderId, held, reason }),
  }).catch(() => null);
  await res?.body?.cancel();
  return Boolean(res?.ok);
}

/** invoice.payment_failed: hold the order's keys. Throws so Stripe redelivers if the Registry is unreachable. */
export async function registryInvoiceFailed(inv: Stripe.Invoice): Promise<string | null> {
  const orderId = registryOrderOf(inv);
  if (!orderId) return null;
  // Events can arrive out of order: a decline delivered after the invoice was paid must not hold the keys.
  const stripe = getStripeClient();
  if (!stripe) throw new Error("stripe_not_configured");
  if (inv.id && (await stripe.invoices.retrieve(inv.id)).status === "paid") return "registry_hold_skipped_paid";
  if (!(await setRegistryHold(orderId, true, `card payment failed on Stripe invoice ${inv.number ?? inv.id}`))) throw new Error("registry_hold_failed");
  return "registry_key_held";
}

/** invoice.paid: lift the hold once no other attempted Registry invoice for the order is still open. */
export async function registryInvoicePaid(inv: Stripe.Invoice): Promise<string | null> {
  const orderId = registryOrderOf(inv);
  const customer = idOf(inv.customer);
  if (!orderId || !customer) return null;
  const stripe = getStripeClient();
  if (!stripe) throw new Error("stripe_not_configured");
  const open = await stripe.invoices.list({ customer, status: "open", limit: 100 });
  const unpaid = open.data.some((i) => i.id !== inv.id && registryOrderOf(i) === orderId && (i.attempt_count ?? 0) > 0);
  if (unpaid) return "registry_hold_kept";
  if (!(await setRegistryHold(orderId, false, "paid"))) throw new Error("registry_release_failed");
  return "registry_key_released";
}

/** customer.subscription.deleted: the plan ended (at the end of the paid period, or after unpaid retries ran out), so the order's keys are revoked. */
export async function registrySubscriptionEnded(sub: Stripe.Subscription, fetchImpl: typeof fetch = fetch): Promise<string | null> {
  const orderId = sub.metadata?.registry_order_id;
  if (!orderId) return null;
  const token = process.env.REGISTRY_PROVISION_TOKEN?.trim();
  if (!token) throw new Error("registry_not_configured");
  const res = await fetchImpl(`${registryApi()}/v1/provision/keys/status`, {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
    body: JSON.stringify({ billing_ref: orderId, status: "revoked", note: `Stripe subscription ${sub.id} ended` }),
  }).catch(() => null);
  await res?.body?.cancel();
  if (!res?.ok) throw new Error("registry_revoke_failed");
  return "registry_key_revoked";
}
