import type Stripe from "stripe";
import { beforeEach, describe, expect, it, vi } from "vitest";

const claimed = new Set<string>();
const store = vi.hoisted(() => ({
  claimStripeEvent: vi.fn(),
  releaseStripeEvent: vi.fn(async (id: string) => void claimed.delete(id)),
  setStripeEventOutcome: vi.fn(async () => {}),
  updateConnectedAccountStatus: vi.fn(async () => true),
  upsertSubscription: vi.fn(async () => {}),
}));
const capturePayment = vi.hoisted(() => vi.fn(async () => true));
vi.mock("@/lib/stripe-store", () => store);
vi.mock("@/lib/onboarding-advance", () => ({ capturePayment }));
const completeRegistryPayment = vi.hoisted(() => vi.fn(async () => true));
vi.mock("@/lib/registry-payment", () => ({ completeRegistryPayment }));
vi.mock("@/lib/stripe-connect", () => ({ transfersStatus: vi.fn(async () => "pending") }));

const { handleStripeEvent } = await import("@/lib/stripe-events");

function event(type: string, object: Record<string, unknown>, id = `evt_${Math.random().toString(36).slice(2)}`): Stripe.Event {
  return { id, type, data: { object }, account: undefined } as unknown as Stripe.Event;
}

describe("handleStripeEvent", () => {
  beforeEach(() => {
    claimed.clear();
    vi.clearAllMocks();
    store.claimStripeEvent.mockImplementation(async (id: string) => (claimed.has(id) ? false : (claimed.add(id), true)));
  });

  it("captures a deal's first payment from a paid checkout session", async () => {
    const r = await handleStripeEvent(event("checkout.session.completed", { id: "cs_1", mode: "payment", payment_status: "paid", payment_intent: "pi_1", metadata: { deal_id: "deal-1" } }));
    expect(capturePayment).toHaveBeenCalledWith("deal-1", "stripe", "pi_1");
    expect(r).toMatchObject({ outcome: "deal_payment_captured", captured: true });
  });

  it("does not capture an unpaid (pending ACH) checkout session", async () => {
    const r = await handleStripeEvent(event("checkout.session.completed", { id: "cs_2", mode: "payment", payment_status: "unpaid", metadata: { deal_id: "deal-2" } }));
    expect(capturePayment).not.toHaveBeenCalled();
    expect(r.outcome).toBe("checkout_unpaid");
  });

  it("handles a redelivered event once", async () => {
    const e = event("invoice.paid", { id: "in_1", metadata: { deal_id: "deal-3" } }, "evt_same");
    await handleStripeEvent(e);
    const again = await handleStripeEvent(e);
    expect(again).toEqual({ duplicate: true, outcome: "duplicate" });
    expect(capturePayment).toHaveBeenCalledTimes(1);
  });

  it("captures a deal subscription's invoice via subscription_details metadata", async () => {
    const r = await handleStripeEvent(event("invoice.paid", { id: "in_sub", metadata: {}, subscription_details: { metadata: { deal_id: "deal-9" } } }));
    expect(capturePayment).toHaveBeenCalledWith("deal-9", "stripe", "in_sub");
    expect(r).toMatchObject({ outcome: "deal_payment_captured", captured: true });
  });

  it("reads deal_id from parent.subscription_details on current API versions", async () => {
    await handleStripeEvent(event("invoice.paid", { id: "in_new", metadata: {}, parent: { type: "subscription_details", subscription_details: { metadata: { deal_id: "deal-10" } } } }));
    expect(capturePayment).toHaveBeenCalledWith("deal-10", "stripe", "in_new");
  });

  it("records subscription lifecycle state", async () => {
    const r = await handleStripeEvent(
      event("customer.subscription.updated", {
        id: "sub_1",
        customer: "cus_1",
        status: "past_due",
        current_period_end: 1800000000,
        cancel_at_period_end: true,
        metadata: { entity: "rtfct" },
        items: { data: [{ price: { lookup_key: "firm-yearly" } }] },
      }),
    );
    expect(store.upsertSubscription).toHaveBeenCalledWith({
      id: "sub_1",
      customerId: "cus_1",
      entityKey: "rtfct",
      priceLookupKey: "firm-yearly",
      status: "past_due",
      currentPeriodEnd: new Date(1800000000 * 1000).toISOString(),
      cancelAtPeriodEnd: true,
    });
    expect(r.outcome).toBe("subscription_past_due");
  });

  it("tracks a connected account's transfers capability", async () => {
    const r = await handleStripeEvent(event("account.updated", { id: "acct_1", details_submitted: true, capabilities: { transfers: "active" } }));
    expect(store.updateConnectedAccountStatus).toHaveBeenCalledWith("acct_1", "active", true);
    expect(r.outcome).toBe("account_transfers_active");
  });

  it("reads a v2 recipient account's transfer status when the v1 snapshot has none", async () => {
    const r = await handleStripeEvent(event("account.updated", { id: "acct_2", details_submitted: false }));
    expect(store.updateConnectedAccountStatus).toHaveBeenCalledWith("acct_2", "pending", false);
    expect(r.outcome).toBe("account_transfers_pending");
  });

  it("acknowledges unhandled types without side effects", async () => {
    const r = await handleStripeEvent(event("charge.refunded", { id: "ch_1" }));
    expect(r.outcome).toBe("ignored");
    expect(capturePayment).not.toHaveBeenCalled();
  });

  it("releases a failed event so Stripe's retry runs it again", async () => {
    completeRegistryPayment.mockRejectedValueOnce(new Error("portal 502"));
    const e = event("checkout.session.completed", { id: "cs_r", payment_status: "paid", metadata: { registry_order_id: "rr-1" } }, "evt_retry");
    await expect(handleStripeEvent(e)).rejects.toThrow("portal 502");
    expect(store.releaseStripeEvent).toHaveBeenCalledWith("evt_retry");
    expect(await handleStripeEvent(e)).toMatchObject({ outcome: "registry_order_paid" });
    expect(completeRegistryPayment).toHaveBeenCalledTimes(2);
  });
});
