/**
 * Standard Enterprise, sold self-serve on a 12-month term: $30,000 upfront on a Mercury ACH or
 * bank-transfer invoice, or $3,000 a month by card through Stripe. A Business customer can also
 * burst to Enterprise at $4,000 a month, month to month. Custom volumes stay sales-quoted. Pure, so the checkout page shows the same Order Form the buyer signs.
 */
export const ENTERPRISE = {
  monthlyCents: 300_000,
  burstCents: 400_000,
  annualCents: 3_000_000,
  quota: 500_000,
  overageCentsPer1000: 500,
  reads: 600,
  checks: 300,
  netDays: 30,
} as const;
export const CADENCES = ["annual", "monthly"] as const;
export const ENTERPRISE_MONTHLY_LOOKUP_KEY = "registry-enterprise-monthly";
export const ENTERPRISE_BURST_LOOKUP_KEY = "registry-enterprise-burst";
export type Cadence = (typeof CADENCES)[number];
/** MSA §5.5: notice once more than 15 days overdue, read-only 7 days after notice, revoked after 30 days overdue. */
export const DUNNING = { noticeAfterDays: 15, readOnlyAfterNoticeDays: 7, revokeAfterDays: 30 } as const;

export const dollars = (cents: number): string => `$${(cents / 100).toLocaleString("en-US", { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;
export const isoDay = (d: Date = new Date()): string => d.toISOString().slice(0, 10);

export function addDays(date: string, n: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return isoDay(d);
}

/** Same day of the month, held to the month's last day (31 January + 1 month = 28 February). */
export function addMonths(date: string, n: number): string {
  const [y = 0, m = 1, d = 1] = date.split("-").map(Number);
  const first = new Date(Date.UTC(y, m - 1 + n, 1));
  const last = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
  return isoDay(new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth(), Math.min(d, last))));
}

export const daysBetween = (from: string, to: string): number => Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);

/** Fee invoice `seq` (1-based) covers this period; dates always count from the term start, so they never drift. */
export function feePeriod(cadence: Cadence, termStart: string, seq: number): { start: string; end: string; amountCents: number } {
  const step = cadence === "annual" ? 12 : 1;
  return {
    start: addMonths(termStart, (seq - 1) * step),
    end: addDays(addMonths(termStart, seq * step), -1),
    amountCents: cadence === "annual" ? ENTERPRISE.annualCents : ENTERPRISE.monthlyCents,
  };
}

export function overageCents(requests: number): { units: number; cents: number } {
  const units = Math.ceil(Math.max(0, requests - ENTERPRISE.quota) / 1000);
  return { units, cents: units * ENTERPRISE.overageCentsPer1000 };
}

/** Payer-facing and unique per order, so a retried create can never bill twice. */
export function invoiceNumber(orderId: string, suffix: string): string {
  return `RR-${orderId.slice(3, 16).toUpperCase()}-${suffix}`;
}

export function enterpriseOrderForm(o: { company: string; cadence: Cadence; termStart: string }): string {
  const fees =
    o.cadence === "annual"
      ? `${dollars(ENTERPRISE.annualCents)} for the 12-month term, invoiced upfront on ${o.termStart}.`
      : `${dollars(ENTERPRISE.monthlyCents)} a month for the 12-month term, charged by card on ${o.termStart} and on the same day of each following month.`;
  const card = o.cadence === "monthly";
  return `ORDER FORM — STANDARD ENTERPRISE

This Order Form is made under the Regulation Registry Master Services Agreement (section 3.2).
Customer: ${o.company}
Plan: Enterprise, with Gold Star change notices
Term: 12 months from ${o.termStart}; renews under section 6.3
Fees: ${fees}
Quota: ${ENTERPRISE.quota.toLocaleString("en-US")} requests a month
Rate pools: ${ENTERPRISE.reads} reads and ${ENTERPRISE.checks} checks a minute
/v1/check: included in the fees above
Overage: ${dollars(ENTERPRISE.overageCentsPer1000)} per 1,000 requests above Quota in a calendar month, ${card ? "charged to the card" : "invoiced"} after that month
Payment: ${card ? "card through Stripe, monthly in advance (section 5.3). Charges are made" : `ACH debit or bank transfer, due ${ENTERPRISE.netDays} days after the invoice date (section 5.3). Invoices are issued`} by FYNYGRYF GROUP LLC as billing agent for CIVITAS GROUP LLC.
Keys: ${card ? "shown once the first card payment clears" : "issued once the first invoice is paid"}
Late payment: section 5.5
Support contact: support@regulation-registry.com
Priority jurisdiction requests: none
`;
}
