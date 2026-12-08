import { beforeEach, describe, expect, it, vi } from "vitest";
import type { OnboardingDeal } from "@/lib/onboarding-store";

const prices: Record<string, { id: string; unit_amount: number; recurring: object | null }> = {
  "firm-monthly": { id: "price_firm", unit_amount: 250000, recurring: { interval: "month" } },
  "tribunal-monthly": { id: "price_trib", unit_amount: 50000, recurring: { interval: "month" } },
  "forensic-monthly": { id: "price_forensic", unit_amount: 200000, recurring: { interval: "month" } },
};
const stripe = vi.hoisted(() => ({
  prices: { list: vi.fn() },
  promotionCodes: { list: vi.fn() },
  customers: { create: vi.fn() },
  subscriptions: { create: vi.fn(), retrieve: vi.fn() },
  invoices: { finalizeInvoice: vi.fn() },
}));
const dest = vi.hoisted(() => ({ destinationFor: vi.fn() }));
vi.mock("@/lib/stripe", () => ({ getStripeClient: () => stripe, automaticTaxOn: () => false }));
vi.mock("@/lib/stripe-connect", () => dest);

const billing = await import("@/lib/stripe-deal-billing");

const deal = { id: "deal-1", planCode: "firm-monthly", tribunal: "tribunal-monthly", company: "Acme", contactEmail: "cfo@acme.com" } as OnboardingDeal;

describe("deal billing on Stripe", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    stripe.prices.list.mockImplementation(async ({ lookup_keys }: { lookup_keys: string[] }) => ({ data: prices[lookup_keys[0]!] ? [prices[lookup_keys[0]!]] : [] }));
    stripe.customers.create.mockResolvedValue({ id: "cus_1" });
    stripe.subscriptions.create.mockResolvedValue({ id: "sub_1" });
    dest.destinationFor.mockResolvedValue({ ok: true, destination: "acct_rtfct" });
  });

  it("verifies the plan price against the rtfct.net amount", async () => {
    expect(await billing.verifyStripePlan("firm-monthly", 250000)).toEqual({ configured: true, ok: true });
    expect(await billing.verifyStripePlan("firm-monthly", 1)).toMatchObject({ ok: false, error: "plan_price_mismatch" });
    expect(await billing.verifyStripePlan("missing", 1)).toMatchObject({ ok: false, error: "plan_not_billable" });
  });

  it("creates one net-30 subscription with the add-on, routed to rtfct, idempotent on the deal id", async () => {
    expect(await billing.createDealSubscription(deal)).toEqual({ configured: true, ok: true, customerId: "cus_1", subscriptionId: "sub_1" });
    expect(stripe.customers.create.mock.calls[0]![1]).toEqual({ idempotencyKey: "deal-deal-1-customer" });
    const [params, opts] = stripe.subscriptions.create.mock.calls[0]!;
    expect(opts.idempotencyKey).toMatch(/^deal-deal-1-subscription-[0-9a-f]{12}$/);
    expect(params).toMatchObject({
      customer: "cus_1",
      items: [{ price: "price_firm" }, { price: "price_trib" }],
      collection_method: "send_invoice",
      days_until_due: 30,
      metadata: { deal_id: "deal-1", entity: "rtfct", plan_code: "firm-monthly", product_line: "exfct" },
      transfer_data: { destination: "acct_rtfct" },
    });
  });

  it("bills the deal's other add-ons as items on the same subscription", async () => {
    await billing.createDealSubscription({ ...deal, optionsJson: JSON.stringify({ addons: [{ code: "forensic-monthly", amountCents: 200000 }, { code: "Bad Code" }] }) });
    expect(stripe.subscriptions.create.mock.calls[0]![0].items).toEqual([{ price: "price_firm" }, { price: "price_trib" }, { price: "price_forensic" }]);
    expect(billing.dealAddOnCodes("not json")).toEqual([]);
  });

  it("applies the order's promotion code to the subscription", async () => {
    await billing.createDealSubscription({ ...deal, optionsJson: JSON.stringify({ retentionDays: 1095, promotionCodeId: "promo_123" }) });
    expect(stripe.subscriptions.create.mock.calls[0]![0]).toMatchObject({ discounts: [{ promotion_code: "promo_123" }] });
    await billing.createDealSubscription({ ...deal, optionsJson: "{}" });
    expect(stripe.subscriptions.create.mock.calls[1]![0].discounts).toBeUndefined();
  });

  it("accepts only an active, unexpired, unspent promotion code", async () => {
    const future = Math.floor(Date.now() / 1000) + 3600;
    stripe.promotionCodes.list.mockResolvedValueOnce({ data: [{ id: "promo_ok", expires_at: future, max_redemptions: 1, times_redeemed: 0 }] });
    expect(await billing.resolvePromotionCode("LAUNCH")).toEqual({ configured: true, ok: true, id: "promo_ok" });
    stripe.promotionCodes.list.mockResolvedValueOnce({ data: [{ id: "promo_used", expires_at: future, max_redemptions: 1, times_redeemed: 1 }] });
    expect(await billing.resolvePromotionCode("LAUNCH")).toMatchObject({ ok: false, error: "promotion_code_invalid" });
    stripe.promotionCodes.list.mockResolvedValueOnce({ data: [] });
    expect(await billing.resolvePromotionCode("NOPE")).toMatchObject({ ok: false, error: "promotion_code_invalid" });
  });

  it("fails closed before touching Stripe objects when rtfct cannot receive transfers", async () => {
    dest.destinationFor.mockResolvedValue({ ok: false, error: "entity_not_onboarded" });
    expect(await billing.createDealSubscription(deal)).toEqual({ configured: true, ok: false, error: "entity_not_onboarded" });
    expect(stripe.customers.create).not.toHaveBeenCalled();
  });

  it("finalizes a draft first invoice and returns its hosted page", async () => {
    stripe.subscriptions.retrieve.mockResolvedValue({ latest_invoice: { id: "in_1", status: "draft" } });
    stripe.invoices.finalizeInvoice.mockResolvedValue({ id: "in_1", status: "open", hosted_invoice_url: "https://invoice.stripe.com/i/x" });
    expect(await billing.dealInvoiceUrl("sub_1")).toEqual({ ok: true, url: "https://invoice.stripe.com/i/x" });
  });
});
