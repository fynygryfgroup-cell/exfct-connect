import { beforeEach, describe, expect, it, vi } from "vitest";

const stripe = vi.hoisted(() => ({
  invoices: { retrieve: vi.fn(), list: vi.fn() },
  paymentIntents: { retrieve: vi.fn() },
  setupIntents: { retrieve: vi.fn(), create: vi.fn() },
  customers: { update: vi.fn() },
  subscriptions: { update: vi.fn(), retrieve: vi.fn() },
}));
vi.mock("@/lib/stripe", () => ({ getStripeClient: () => stripe, automaticTaxOn: () => false }));
vi.mock("@/lib/stripe-connect", () => ({ destinationFor: vi.fn() }));

const billing = await import("@/lib/stripe-deal-billing");

const card = { id: "pm_1", type: "card", card: { brand: "visa", last4: "4242", exp_month: 12, exp_year: 2030 } };

describe("portal invoice billing", () => {
  beforeEach(() => vi.clearAllMocks());

  it("pays only an open invoice of the deal's own customer", async () => {
    stripe.invoices.retrieve.mockResolvedValueOnce({ customer: "cus_other", status: "open", payment_intent: { client_secret: "pi_x" } });
    expect(await billing.invoicePaymentSession("cus_1", "in_1")).toEqual({ ok: false, error: "not_found" });
    stripe.invoices.retrieve.mockResolvedValueOnce({ customer: "cus_1", status: "void", payment_intent: null });
    expect(await billing.invoicePaymentSession("cus_1", "in_1")).toEqual({ ok: false, error: "not_payable" });
    stripe.invoices.retrieve.mockResolvedValueOnce({ customer: "cus_1", status: "open", amount_due: 500, hosted_invoice_url: "https://inv", payment_intent: { client_secret: "pi_secret" } });
    expect(await billing.invoicePaymentSession("cus_1", "in_1")).toEqual({ ok: true, clientSecret: "pi_secret", url: "https://inv", amountDue: 500 });
  });

  it("sets a saved method as default only for the deal's customer once setup succeeded", async () => {
    stripe.setupIntents.retrieve.mockResolvedValueOnce({ customer: "cus_other", status: "succeeded", payment_method: card });
    expect(await billing.setDealPaymentMethod("cus_1", "sub_1", "seti_1")).toEqual({ ok: false, error: "not_found" });
    stripe.setupIntents.retrieve.mockResolvedValueOnce({ customer: "cus_1", status: "requires_action", payment_method: card });
    expect(await billing.setDealPaymentMethod("cus_1", "sub_1", "seti_1")).toEqual({ ok: false, error: "setup_not_complete" });
    expect(stripe.customers.update).not.toHaveBeenCalled();
    stripe.setupIntents.retrieve.mockResolvedValueOnce({ customer: "cus_1", status: "succeeded", payment_method: card });
    expect(await billing.setDealPaymentMethod("cus_1", "sub_1", "seti_1")).toMatchObject({ ok: true, paymentMethod: { brand: "visa", last4: "4242" } });
    expect(stripe.customers.update).toHaveBeenCalledWith("cus_1", { invoice_settings: { default_payment_method: "pm_1" } });
    expect(stripe.subscriptions.update).toHaveBeenCalledWith("sub_1", { default_payment_method: "pm_1", collection_method: "charge_automatically" });
  });

  it("lists non-draft invoices with receipt links and the subscription's default method", async () => {
    stripe.invoices.list.mockResolvedValue({
      data: [
        { id: "in_d", status: "draft", created: 1 },
        { id: "in_p", number: "EX-1", status: "paid", created: 1_800_000_000, total: 100, amount_due: 100, amount_paid: 100, currency: "usd", status_transitions: { paid_at: 1_800_000_100 }, invoice_pdf: "https://pdf", charge: { receipt_url: "https://rcpt" }, lines: { data: [] } },
      ],
    });
    stripe.subscriptions.retrieve.mockResolvedValue({ collection_method: "send_invoice", default_payment_method: null, customer: { invoice_settings: { default_payment_method: card } } });
    const res = await billing.dealInvoices("cus_1", "sub_1");
    expect(res).toMatchObject({ ok: true, autopay: false, paymentMethod: { last4: "4242" }, invoices: [{ id: "in_p", receiptUrl: "https://rcpt", pdfUrl: "https://pdf" }] });
    if (res.ok) expect(res.invoices).toHaveLength(1);
  });
});
