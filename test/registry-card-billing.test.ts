import type Stripe from "stripe";
import { beforeEach, describe, expect, it, vi } from "vitest";

const stripe = vi.hoisted(() => ({ invoices: { list: vi.fn(), retrieve: vi.fn() } }));
vi.mock("@/lib/stripe", () => ({ getStripeClient: () => stripe }));
vi.mock("@/lib/prisma", () => ({ prisma: {} }));
vi.mock("@/lib/registry-billing", () => ({ usageFor: vi.fn() }));
vi.mock("@/lib/registry-orders", () => ({ paidCardOrders: vi.fn(async () => []), registryApi: () => "https://api.test" }));

const { cardOverage, registryInvoiceFailed, registryInvoicePaid, registryOrderOf, registrySubscriptionEnded } = await import("@/lib/registry-card-billing");

const inv = (o: Record<string, unknown>) => ({ id: "in_1", customer: "cus_1", ...o }) as unknown as Stripe.Invoice;
const calls: { url: string; body: Record<string, unknown> }[] = [];

describe("card overage", () => {
  it("bills Business $7.50 per started 1,000 above 50,000, stopping at the 250,000 cap", () => {
    expect(cardOverage("business", 50_000)).toMatchObject({ units: 0, cents: 0 });
    expect(cardOverage("business", 150_000)).toMatchObject({ units: 100, cents: 75_000 });
    expect(cardOverage("business", 50_001)).toMatchObject({ units: 1, cents: 750 });
    expect(cardOverage("business", 400_000)).toMatchObject({ units: 200, cents: 150_000 });
  });

  it("bills Enterprise card months and burst months $5 per started 1,000 above 500,000", () => {
    expect(cardOverage("enterprise", 500_000).units).toBe(0);
    expect(cardOverage("enterprise", 600_001)).toMatchObject({ units: 101, cents: 50_500 });
  });
});

describe("card holds", () => {
  beforeEach(() => {
    calls.length = 0;
    vi.stubEnv("REGISTRY_PROVISION_TOKEN", "t");
    vi.stubGlobal("fetch", vi.fn(async (url: string, init: RequestInit) => {
      calls.push({ url, body: JSON.parse(String(init.body)) });
      return new Response("{}");
    }));
    stripe.invoices.list.mockResolvedValue({ data: [] });
    stripe.invoices.retrieve.mockResolvedValue({ status: "open" });
  });

  it("finds the order on overage invoices and on subscription renewals", () => {
    expect(registryOrderOf(inv({ metadata: { registry_order_id: "ro-1" } }))).toBe("ro-1");
    expect(registryOrderOf(inv({ parent: { subscription_details: { metadata: { registry_order_id: "ro-2" } } } }))).toBe("ro-2");
    expect(registryOrderOf(inv({ metadata: {} }))).toBeNull();
  });

  it("holds the keys when a card payment fails", async () => {
    expect(await registryInvoiceFailed(inv({ number: "A-1", metadata: { registry_order_id: "ro-1" } }))).toBe("registry_key_held");
    expect(calls[0]).toMatchObject({ url: "https://api.test/v1/provision/keys/hold", body: { billing_ref: "ro-1", held: true } });
  });

  it("does not hold the keys when a late decline arrives for an invoice already paid", async () => {
    stripe.invoices.retrieve.mockResolvedValueOnce({ status: "paid" });
    expect(await registryInvoiceFailed(inv({ metadata: { registry_order_id: "ro-1" } }))).toBe("registry_hold_skipped_paid");
    expect(calls).toHaveLength(0);
  });

  it("throws so Stripe redelivers when the Registry cannot be reached", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("", { status: 503 })));
    await expect(registryInvoiceFailed(inv({ metadata: { registry_order_id: "ro-1" } }))).rejects.toThrow("registry_hold_failed");
  });

  it("lifts the hold only when no other attempted invoice for the order is open", async () => {
    stripe.invoices.list.mockResolvedValueOnce({ data: [inv({ id: "in_2", attempt_count: 1, metadata: { registry_order_id: "ro-1" } })] });
    expect(await registryInvoicePaid(inv({ metadata: { registry_order_id: "ro-1" } }))).toBe("registry_hold_kept");
    expect(calls).toHaveLength(0);
    expect(await registryInvoicePaid(inv({ metadata: { registry_order_id: "ro-1" } }))).toBe("registry_key_released");
    expect(calls[0]?.body).toMatchObject({ billing_ref: "ro-1", held: false });
  });

  it("revokes the order's keys when its subscription ends, and ignores other subscriptions", async () => {
    const sub = (metadata: Record<string, string>) => ({ id: "sub_1", metadata }) as unknown as Stripe.Subscription;
    expect(await registrySubscriptionEnded(sub({ registry_order_id: "ro-1" }))).toBe("registry_key_revoked");
    expect(calls[0]).toMatchObject({ url: "https://api.test/v1/provision/keys/status", body: { billing_ref: "ro-1", status: "revoked" } });
    expect(await registrySubscriptionEnded(sub({ deal_id: "d-1" }))).toBeNull();
  });

  it("ignores invoices that are not the Registry's", async () => {
    expect(await registryInvoicePaid(inv({ metadata: { deal_id: "d-1" } }))).toBeNull();
    expect(await registryInvoiceFailed(inv({ metadata: {} }))).toBeNull();
  });
});
