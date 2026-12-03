import type Stripe from "stripe";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/funnel", () => ({ recordFunnelEvent: vi.fn(async () => undefined) }));
const deal = { id: "deal-1", company: "Acme", contactName: "Ada", contactEmail: "a@acme.com", planCode: "firm-yearly" };
vi.mock("@/lib/onboarding-store", () => ({ getDeal: vi.fn(async (id: string) => (id === "deal-1" ? deal : null)) }));
vi.mock("@/lib/stripe", () => ({ getStripeClient: () => ({ customers: { retrieve: async () => ({ id: "cus_1", metadata: { deal_id: "deal-1" } }) } }) }));

const { mailInvoiceOverdue, mailPaymentSettled, mailSubscriptionEnded, mailUsageThreshold } = await import("@/lib/lifecycle-mail");
type Body = { event: string; deal_id: string; email: { template: string; text: string; subject: string } };
const DAY = 86_400_000;

describe("lifecycle mail", () => {
  let bodies: Body[];
  beforeEach(() => {
    bodies = [];
    process.env.RTFCT_NOTIFY_WEBHOOK_URL = "https://n8n.example/notify";
    vi.stubGlobal("fetch", vi.fn(async (_u: string, init: { body: string }) => (bodies.push(JSON.parse(init.body)), new Response("{}", { status: 200 }))));
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    delete process.env.RTFCT_NOTIFY_WEBHOOK_URL;
  });

  it("invoice.paid sends a payment-settled receipt with amount and tax", async () => {
    const inv = { id: "in_1", number: "INV-1", amount_paid: 432000, tax: 32000, currency: "usd", metadata: { deal_id: "deal-1" }, hosted_invoice_url: "https://invoice.stripe.com/i/1", status_transitions: { paid_at: 1_800_000_000 }, period_start: 1_700_000_000, period_end: 1_700_000_000, lines: { data: [{ period: { start: 1_800_000_000, end: 1_831_536_000 } }] } } as unknown as Stripe.Invoice;
    expect(await mailPaymentSettled(inv)).toBe("sent");
    expect(bodies[0]).toMatchObject({ event: "payment_settled", deal_id: "deal-1", email: { template: "payment-settled" } });
    expect(bodies[0]!.email.text).toContain("USD 4,320.00");
    expect(bodies[0]!.email.text).toContain("USD 320.00");
    expect(bodies[0]!.email.text).toContain("https://invoice.stripe.com/i/1");
    expect(bodies[0]!.email.text).toContain("2027-01-15 to 2028-01-15");
  });

  it("reads tax from total_taxes on current API versions", async () => {
    const inv = { id: "in_b", amount_paid: 108000, total_taxes: [{ amount: 5000 }, { amount: 3000 }], currency: "usd", metadata: { deal_id: "deal-1" } } as unknown as Stripe.Invoice;
    await mailPaymentSettled(inv);
    expect(bodies[0]!.email.text).toContain("USD 80.00");
  });

  it("invoice.overdue gives at least 10 days' notice and 30 days overdue before suspension (MSA 4.4)", async () => {
    const now = Date.parse("2027-03-01T00:00:00Z");
    const inv = { id: "in_2", amount_remaining: 100000, currency: "usd", due_date: (now - 5 * DAY) / 1000, metadata: { deal_id: "deal-1" } } as unknown as Stripe.Invoice;
    await mailInvoiceOverdue(inv, now);
    expect(bodies[0]!.email.template).toBe("suspension-notice");
    expect(bodies[0]!.email.text).toContain("2027-03-26");
    expect(bodies[0]!.email.text).toContain("No Record, vault content or configuration is deleted");
  });

  it("customer.subscription.deleted opens the 90-day export window", async () => {
    const sub = { id: "sub_1", ended_at: Date.parse("2027-01-01T00:00:00Z") / 1000, metadata: { deal_id: "deal-1" } } as unknown as Stripe.Subscription;
    await mailSubscriptionEnded(sub);
    expect(bodies[0]!.email.template).toBe("export-window");
    expect(bodies[0]!.email.text).toContain("2027-04-01");
  });

  it("billing.alert.triggered maps the alert title to warning or suspension", async () => {
    const t = (title: string) => ({ customer: "cus_1", value: 1200, alert: { title, usage_threshold: { gte: 1000, meter: "mtr_1" } } }) as unknown as Stripe.Billing.AlertTriggered;
    await mailUsageThreshold(t("usage-warning record requests"));
    await mailUsageThreshold(t("usage-suspension record requests"));
    expect(bodies[0]!.email.subject).toContain("approaching your plan limit");
    expect(bodies[1]!.email.subject).toContain("suspension threshold");
    expect(bodies[1]!.email.text).toContain("non-destructive");
  });

  it("sends nothing for an invoice that is not a deal's", async () => {
    expect(await mailPaymentSettled({ id: "in_x", amount_paid: 1, currency: "usd", metadata: {} } as unknown as Stripe.Invoice)).toBe("no_deal");
    expect(bodies).toHaveLength(0);
  });
});
