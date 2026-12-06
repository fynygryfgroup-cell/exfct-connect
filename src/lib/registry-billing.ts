/**
 * Standard Enterprise billing on Mercury. Connect is the only source of billing truth: it
 * creates the customer and each invoice (unique numbers, so retries never bill twice),
 * reads payment back from Mercury, opens the key on the first paid invoice, invoices
 * overage after each month, and applies MSA §5.5 to overdue invoices. Mercury has no
 * invoice series and no invoice-paid event, so n8n calls runRegistryBilling on a schedule
 * and the Mercury transaction webhook triggers an extra sync.
 */
import { renderEmail } from "@/lib/email/templates";
import { prisma } from "@/lib/prisma";
import { mercury } from "@/lib/mercury";
import { claimLinkToken, connectUrl, getRegistryOrder, PORTAL_URL, registryApi, textOf, type RegistryOrder } from "@/lib/registry-orders";
import { completeRegistryPayment } from "@/lib/registry-payment";
import {
  addDays,
  daysBetween,
  dollars,
  DUNNING,
  ENTERPRISE,
  feePeriod,
  invoiceNumber,
  isoDay,
  overageCents,
  type Cadence,
} from "@/lib/registry-enterprise";

type KeyStatus = "active" | "read-only" | "revoked";
export type Billing = {
  orderId: string;
  cadence: Cadence;
  termStart: string;
  customerId: string | null;
  status: "open" | "active" | "ended";
  keyStatus: KeyStatus;
  portalSyncedAt: string | null;
};
export type Invoice = {
  number: string;
  orderId: string;
  kind: "fee" | "overage";
  seq: number;
  periodStart: string;
  periodEnd: string;
  amountCents: number;
  quantity: number;
  invoiceDate: string;
  dueDate: string;
  mercuryId: string | null;
  status: "pending" | "sent" | "paid" | "cancelled" | "none";
  paidAt: string | null;
  noticeAt: string | null;
};
export type BillingReport = { sent: number; paid: number; issued: number; usage: number; notices: number; keyChanges: number; errors: string[] };

export async function ensureBillingTables(): Promise<void> {
  await prisma.$executeRawUnsafe(`CREATE TABLE IF NOT EXISTS registry_billing (
    order_id TEXT PRIMARY KEY, cadence TEXT NOT NULL, term_start TEXT NOT NULL, mercury_customer_id TEXT,
    status TEXT NOT NULL DEFAULT 'open', key_status TEXT NOT NULL DEFAULT 'active', portal_synced_at TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now')))`);
  await prisma.$executeRawUnsafe(`CREATE TABLE IF NOT EXISTS registry_invoices (
    invoice_number TEXT PRIMARY KEY, order_id TEXT NOT NULL, kind TEXT NOT NULL, seq INTEGER NOT NULL,
    period_start TEXT NOT NULL, period_end TEXT NOT NULL, amount_cents INTEGER NOT NULL, quantity INTEGER NOT NULL DEFAULT 1,
    invoice_date TEXT NOT NULL, due_date TEXT NOT NULL, mercury_invoice_id TEXT, status TEXT NOT NULL DEFAULT 'pending',
    paid_at TEXT, notice_at TEXT, created_at TEXT NOT NULL DEFAULT (datetime('now')),
    UNIQUE (order_id, kind, seq))`);
}

type Row = Record<string, string | number | Date | null>;
const s = (v: unknown): string => textOf(v) ?? "";
const toBilling = (r: Row): Billing => ({
  orderId: s(r.order_id),
  cadence: s(r.cadence) as Cadence,
  termStart: s(r.term_start),
  customerId: r.mercury_customer_id ? s(r.mercury_customer_id) : null,
  status: s(r.status) as Billing["status"],
  keyStatus: s(r.key_status) as KeyStatus,
  portalSyncedAt: r.portal_synced_at ? s(r.portal_synced_at) : null,
});
const toInvoice = (r: Row): Invoice => ({
  number: s(r.invoice_number),
  orderId: s(r.order_id),
  kind: s(r.kind) as Invoice["kind"],
  seq: Number(r.seq),
  periodStart: s(r.period_start),
  periodEnd: s(r.period_end),
  amountCents: Number(r.amount_cents),
  quantity: Number(r.quantity ?? 1),
  invoiceDate: s(r.invoice_date),
  dueDate: s(r.due_date),
  mercuryId: r.mercury_invoice_id ? s(r.mercury_invoice_id) : null,
  status: s(r.status) as Invoice["status"],
  paidAt: r.paid_at ? s(r.paid_at) : null,
  noticeAt: r.notice_at ? s(r.notice_at) : null,
});

export async function getBilling(orderId: string): Promise<Billing | null> {
  await ensureBillingTables();
  const rows = await prisma.$queryRaw<Row[]>`SELECT * FROM registry_billing WHERE order_id = ${orderId}`;
  return rows[0] ? toBilling(rows[0]) : null;
}

export async function orderInvoices(orderId: string): Promise<Invoice[]> {
  await ensureBillingTables();
  return (await prisma.$queryRaw<Row[]>`SELECT * FROM registry_invoices WHERE order_id = ${orderId} ORDER BY invoice_date, invoice_number`).map(toInvoice);
}

async function insertInvoice(i: Omit<Invoice, "mercuryId" | "paidAt" | "noticeAt">): Promise<void> {
  await prisma.$executeRaw`
    INSERT OR IGNORE INTO registry_invoices (invoice_number, order_id, kind, seq, period_start, period_end, amount_cents, quantity, invoice_date, due_date, status)
    VALUES (${i.number}, ${i.orderId}, ${i.kind}, ${i.seq}, ${i.periodStart}, ${i.periodEnd}, ${i.amountCents}, ${i.quantity}, ${i.invoiceDate}, ${i.dueDate}, ${i.status})`;
}

function feeInvoice(orderId: string, cadence: Cadence, termStart: string, seq: number): Omit<Invoice, "mercuryId" | "paidAt" | "noticeAt"> {
  const p = feePeriod(cadence, termStart, seq);
  return {
    number: invoiceNumber(orderId, `F${String(seq).padStart(3, "0")}`),
    orderId,
    kind: "fee",
    seq,
    periodStart: p.start,
    periodEnd: p.end,
    amountCents: p.amountCents,
    quantity: 1,
    invoiceDate: p.start,
    dueDate: addDays(p.start, ENTERPRISE.netDays),
    status: "pending",
  };
}

/** Called on signing: records the cadence and term, then emails the first invoice. */
export async function startEnterpriseBilling(order: RegistryOrder, cadence: Cadence, termStart: string): Promise<{ invoice: Invoice; sent: boolean; error?: string | undefined }> {
  await ensureBillingTables();
  await prisma.$executeRaw`INSERT OR IGNORE INTO registry_billing (order_id, cadence, term_start) VALUES (${order.id}, ${cadence}, ${termStart})`;
  await insertInvoice(feeInvoice(order.id, cadence, termStart, 1));
  const billing = (await getBilling(order.id)) as Billing;
  const first = (await orderInvoices(order.id))[0] as Invoice;
  // The invoice row is stored, so the billing run resends or reconciles it by number if this throws.
  const r = await sendInvoice(first, order, billing).catch((err: unknown) => ({ ok: false as const, error: err instanceof Error ? err.message : "failed" }));
  return { invoice: first, sent: r.ok, error: r.ok ? undefined : r.error };
}

function lineItem(i: Invoice): { name: string; unitPrice: number; quantity: number } {
  return i.kind === "fee"
    ? { name: `Regulation Registry Enterprise, ${i.periodStart} to ${i.periodEnd}`, unitPrice: i.amountCents / 100, quantity: 1 }
    : {
        name: `Regulation Registry overage, ${i.periodStart.slice(0, 7)}: per 1,000 requests above ${ENTERPRISE.quota.toLocaleString("en-US")}`,
        unitPrice: ENTERPRISE.overageCentsPer1000 / 100,
        quantity: i.quantity,
      };
}

type MercuryInvoice = { id: string; status?: string; invoiceNumber?: string; slug?: string };

/** Mercury's public pay page for an invoice slug. */
export const mercuryPayUrl = (slug: string | undefined): string => (slug && /^[a-z0-9]+$/i.test(slug) ? `https://app.mercury.com/pay/${slug}` : "");

async function findByNumber(number: string): Promise<MercuryInvoice | null> {
  const r = await mercury<{ invoices?: MercuryInvoice[] }>("GET", "/ar/invoices?limit=1000&order=desc");
  return r.ok ? (r.body.invoices ?? []).find((x) => x.invoiceNumber === number) ?? null : null;
}

async function sendInvoice(i: Invoice, order: RegistryOrder, billing: Billing): Promise<{ ok: true } | { ok: false; error: string }> {
  if (i.status !== "pending") return { ok: true };
  let customerId = billing.customerId;
  if (!customerId) {
    const c = await mercury<{ id: string }>("POST", "/ar/customers", { name: order.company, email: order.email });
    if (!c.ok) return { ok: false, error: c.error };
    customerId = c.body.id;
    billing.customerId = customerId;
    await prisma.$executeRaw`UPDATE registry_billing SET mercury_customer_id = ${customerId} WHERE order_id = ${order.id}`;
  }
  let created = await mercury<MercuryInvoice>("POST", "/ar/invoices", {
    customerId,
    destinationAccountId: process.env.MERCURY_ACCOUNT_ID?.trim(),
    invoiceNumber: i.number,
    invoiceDate: i.invoiceDate,
    dueDate: i.dueDate,
    servicePeriodStartDate: i.periodStart,
    servicePeriodEndDate: i.periodEnd,
    lineItems: [lineItem(i)],
    ccEmails: [],
    creditCardEnabled: false,
    achDebitEnabled: true,
    useRealAccountNumber: false,
    // Connect sends the branded Registry invoice email instead of Mercury's own.
    sendEmailOption: "DontSend",
    payerMemo: `Regulation Registry order ${order.id}. Pay by ACH debit or bank transfer.`,
    internalNote: `Connect ${order.id} ${i.kind} ${i.seq}`,
  });
  if (!created.ok && created.status >= 400 && created.status < 500) {
    // An earlier attempt may have created it before the reply was lost.
    const existing = await findByNumber(i.number);
    if (existing) created = { ok: true, status: 200, body: existing };
  }
  if (!created.ok) return { ok: false, error: created.error };
  await prisma.$executeRaw`UPDATE registry_invoices SET status = 'sent', mercury_invoice_id = ${created.body.id} WHERE invoice_number = ${i.number} AND status = 'pending'`;
  i.status = "sent";
  i.mercuryId = created.body.id;
  const line = lineItem(i);
  const { html, text, subject } = renderEmail("registry-invoice", "regulation-registry", {
    company: order.company,
    "invoice-id": i.number,
    amount: `USD ${((line.unitPrice * line.quantity)).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
    "due-date": i.dueDate,
    description: line.name,
    "pay-url": mercuryPayUrl(created.body.slug),
    "order-id": order.id,
  });
  await billingMail("invoice_issued", order.email, subject, text, html);
  return { ok: true };
}

/** Reads each sent invoice back from Mercury; the first paid fee opens the order. */
async function syncInvoice(i: Invoice, report: BillingReport): Promise<boolean> {
  if (i.status !== "sent" || !i.mercuryId) return true;
  const r = await mercury<MercuryInvoice>("GET", `/ar/invoices/${i.mercuryId}`);
  if (!r.ok) {
    report.errors.push(`${i.number}:${r.error}`);
    return false;
  }
  if (r.body.status === "Paid") {
    await prisma.$executeRaw`UPDATE registry_invoices SET status = 'paid', paid_at = ${new Date().toISOString()} WHERE invoice_number = ${i.number} AND status = 'sent'`;
    i.status = "paid";
    report.paid++;
  } else if (r.body.status === "Cancelled") {
    await prisma.$executeRaw`UPDATE registry_invoices SET status = 'cancelled' WHERE invoice_number = ${i.number} AND status = 'sent'`;
    i.status = "cancelled";
  }
  return true;
}

/** Derived from the stored invoice, so a failed write here is repaired by the next run. */
async function activateIfFirstPaid(orderId: string): Promise<void> {
  await prisma.$executeRaw`UPDATE registry_billing SET status = 'active' WHERE order_id = ${orderId} AND status = 'open' AND EXISTS (SELECT 1 FROM registry_invoices WHERE order_id = ${orderId} AND kind = 'fee' AND seq = 1 AND status = 'paid')`;
}

/** Mirrors the first payment into the order and the portal until the portal confirms. */
async function openPaidOrder(b: Billing, report: BillingReport): Promise<void> {
  if (b.status !== "active" || b.portalSyncedAt) return;
  try {
    await completeRegistryPayment(b.orderId, invoiceNumber(b.orderId, "F001"), b.cadence);
    await prisma.$executeRaw`UPDATE registry_billing SET portal_synced_at = ${new Date().toISOString()} WHERE order_id = ${b.orderId}`;
    b.portalSyncedAt = new Date().toISOString();
    const order = await getRegistryOrder(b.orderId);
    if (order && !order.keyId && !(await sendKeyReady(order))) report.errors.push(`${b.orderId}:key_ready_mail`);
  } catch (err) {
    report.errors.push(`${b.orderId}:portal:${err instanceof Error ? err.message : "failed"}`);
  }
}

/** One order: used by the welcome page so a buyer who just paid need not wait for the schedule. */
export async function syncOrder(orderId: string): Promise<BillingReport> {
  const report: BillingReport = { sent: 0, paid: 0, issued: 0, usage: 0, notices: 0, keyChanges: 0, errors: [] };
  const b = await getBilling(orderId);
  if (!b) return report;
  for (const i of await orderInvoices(orderId)) await syncInvoice(i, report);
  await activateIfFirstPaid(orderId);
  await openPaidOrder((await getBilling(orderId)) as Billing, report);
  return report;
}

export async function usageFor(orderId: string, month: string): Promise<number | null> {
  const token = process.env.REGISTRY_PROVISION_TOKEN?.trim();
  if (!token) return null;
  const res = await fetch(`${registryApi()}/v1/provision/keys?billing_ref=${orderId}&month=${month}`, { headers: { authorization: `Bearer ${token}` } }).catch(() => null);
  if (!res?.ok) return null;
  const body = (await res.json()) as { keys?: { requests?: number }[] };
  return (body.keys ?? []).reduce((n, k) => n + (k.requests ?? 0), 0);
}

const monthOf = (date: string): string => date.slice(0, 7);
const nextMonth = (month: string): string => {
  const [y = 0, m = 0] = month.split("-").map(Number);
  return m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, "0")}`;
};

async function billingMail(event: "overdue_notice" | "key_ready" | "invoice_issued", to: string, subject: string, text: string, html: string): Promise<boolean> {
  const url = process.env.REGISTRY_BILLING_MAIL_URL?.trim();
  const token = process.env.REGISTRY_BILLING_MAIL_TOKEN?.trim();
  if (!url || !token) return false;
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
      body: JSON.stringify({ event, to, subject, text, html }),
    });
    await res.body?.cancel();
    return res.ok;
  } catch {
    return false;
  }
}

export function keyReadyText(order: RegistryOrder, link: string): string {
  return `Invoice ${invoiceNumber(order.id, "F001")} is paid, and the API key for ${order.company} is ready.

Open it here. The key is shown once, and this link works until it is opened:
${link}

Your signed agreement, keys and usage are in the client portal:
${PORTAL_URL}
Sign in with ${order.email}. First visit: create your account with that address at
${PORTAL_URL}/account/signup

Questions: support@regulation-registry.com
`;
}

async function sendKeyReady(order: RegistryOrder): Promise<boolean> {
  const token = await claimLinkToken(order.id);
  if (!token) return false;
  const link = `${connectUrl()}/registry/welcome?order=${order.id}#k=${token}`;
  const { html } = renderEmail("registry-key-ready", "regulation-registry", {
    company: order.company, "invoice-id": invoiceNumber(order.id, "F001"), "key-link": link, email: order.email, "portal-url": PORTAL_URL,
  });
  return billingMail("key_ready", order.email, "Your Regulation Registry Enterprise key is ready", keyReadyText(order, link), html);
}

async function sendOverdueNotice(order: RegistryOrder, i: Invoice, overdue: number): Promise<boolean> {
  const readOnlyOn = addDays(isoDay(), DUNNING.readOnlyAfterNoticeDays);
  const revokeOn = addDays(i.dueDate, DUNNING.revokeAfterDays + 1);
  const text = `Invoice ${i.number} for ${dollars(i.amountCents)} was due on ${i.dueDate} and is ${overdue} days overdue.

Under section 5.5 of the Regulation Registry Master Services Agreement, the API keys on order ${order.id} may be set to read-only on ${readOnlyOn} and revoked on ${revokeOn} if it stays unpaid. Access is restored when the overdue amount is paid.

The invoice was emailed by Mercury on behalf of FYNYGRYF GROUP LLC, billing agent for CIVITAS GROUP LLC. If you have already paid, please disregard this notice.

Questions: support@regulation-registry.com
`;
  const { html } = renderEmail("registry-overdue", "regulation-registry", {
    "invoice-id": i.number, amount: dollars(i.amountCents), "due-date": i.dueDate, "days-overdue": String(overdue),
    "order-id": order.id, "read-only-on": readOnlyOn, "revoke-on": revokeOn,
  });
  return billingMail("overdue_notice", order.email, `Regulation Registry invoice ${i.number} is overdue`, text, html);
}

async function setKeyStatus(orderId: string, status: KeyStatus, note: string): Promise<boolean> {
  const token = process.env.REGISTRY_PROVISION_TOKEN?.trim();
  if (!token) return false;
  const res = await fetch(`${registryApi()}/v1/provision/keys/status`, {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
    body: JSON.stringify({ billing_ref: orderId, status, note }),
  }).catch(() => null);
  await res?.body?.cancel();
  return Boolean(res?.ok);
}

/** MSA §5.5 for one order: the worst overdue invoice decides the keys' status. */
export function dunningTarget(invoices: Invoice[], today: string): { status: KeyStatus; notify: Invoice[] } {
  let status: KeyStatus = "active";
  const notify: Invoice[] = [];
  for (const i of invoices) {
    if (i.status !== "sent") continue;
    const overdue = daysBetween(i.dueDate, today);
    if (overdue <= DUNNING.noticeAfterDays) continue;
    if (!i.noticeAt) {
      notify.push(i);
      continue;
    }
    if (overdue > DUNNING.revokeAfterDays) status = "revoked";
    else if (status === "active" && daysBetween(i.noticeAt.slice(0, 10), today) >= DUNNING.readOnlyAfterNoticeDays) status = "read-only";
  }
  return { status, notify };
}

/** The scheduled run: send what failed, read payments, issue due invoices, bill overage, apply §5.5. */
export async function runRegistryBilling(today = isoDay()): Promise<BillingReport> {
  await ensureBillingTables();
  const report: BillingReport = { sent: 0, paid: 0, issued: 0, usage: 0, notices: 0, keyChanges: 0, errors: [] };
  const rows = await prisma.$queryRaw<Row[]>`SELECT * FROM registry_billing WHERE status <> 'ended'`;
  for (const b of rows.map(toBilling)) {
    const order = await getRegistryOrder(b.orderId);
    if (!order) continue;
    try {
      let invoices = await orderInvoices(b.orderId);
      let unread = false;
      for (const i of invoices) {
        if (i.status === "pending") {
          const r = await sendInvoice(i, order, b);
          if (r.ok) report.sent++;
          else report.errors.push(`${i.number}:${r.error}`);
        }
        if (!(await syncInvoice(i, report))) unread = true;
      }
      await activateIfFirstPaid(b.orderId);
      const current = (await getBilling(b.orderId)) as Billing;
      await openPaidOrder(current, report);
      if (current.status !== "active") continue;

      const fees = invoices.filter((i) => i.kind === "fee").length;
      for (let seq = fees + 1, n = 0; n < 3 && feePeriod(current.cadence, current.termStart, seq).start <= today; seq++, n++) {
        await insertInvoice(feeInvoice(b.orderId, current.cadence, current.termStart, seq));
        report.issued++;
      }

      const billed = new Set(invoices.filter((i) => i.kind === "overage").map((i) => monthOf(i.periodStart)));
      for (let m = monthOf(current.termStart), n = 0; m < monthOf(today) && n < 3; m = nextMonth(m)) {
        if (billed.has(m)) continue;
        n++;
        const used = await usageFor(b.orderId, m);
        if (used === null) {
          report.errors.push(`${b.orderId}:usage:${m}`);
          break;
        }
        const { units, cents } = overageCents(used);
        const start = `${m}-01`;
        await insertInvoice({
          number: invoiceNumber(b.orderId, `U${m.replace("-", "")}`),
          orderId: b.orderId,
          kind: "overage",
          seq: Number(m.replace("-", "")),
          periodStart: start,
          periodEnd: addDays(`${nextMonth(m)}-01`, -1),
          amountCents: cents,
          quantity: units,
          invoiceDate: today,
          dueDate: addDays(today, ENTERPRISE.netDays),
          status: units ? "pending" : "none",
        });
        report.usage++;
      }

      invoices = await orderInvoices(b.orderId);
      for (const i of invoices) {
        if (i.status !== "pending") continue;
        const r = await sendInvoice(i, order, current);
        if (r.ok) report.sent++;
        else report.errors.push(`${i.number}:${r.error}`);
      }

      // An invoice Mercury could not confirm may already be paid: no notice or key change this run.
      if (unread) continue;
      const { status, notify } = dunningTarget(invoices, today);
      for (const i of notify) {
        if (await sendOverdueNotice(order, i, daysBetween(i.dueDate, today))) {
          await prisma.$executeRaw`UPDATE registry_invoices SET notice_at = ${new Date().toISOString()} WHERE invoice_number = ${i.number}`;
          report.notices++;
        } else report.errors.push(`${i.number}:notice`);
      }
      // A revoked key stays revoked; restoring access after payment means reissuing it.
      if (status !== current.keyStatus && current.keyStatus !== "revoked") {
        if (await setKeyStatus(b.orderId, status, `MSA 5.5 ${status === "active" ? "paid" : "overdue"}`)) {
          await prisma.$executeRaw`UPDATE registry_billing SET key_status = ${status} WHERE order_id = ${b.orderId}`;
          report.keyChanges++;
        } else report.errors.push(`${b.orderId}:key-status`);
      }
    } catch (err) {
      report.errors.push(`${b.orderId}:${err instanceof Error ? err.message : "failed"}`);
    }
  }
  return report;
}
