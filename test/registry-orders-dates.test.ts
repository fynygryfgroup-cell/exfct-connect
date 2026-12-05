import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/prisma", () => ({ prisma: {} }));

const { textOf, toOrder } = await import("@/lib/registry-orders");

describe("registry order rows from the D1 adapter", () => {
  it("keeps ISO timestamps that come back as Date objects as ISO strings", () => {
    const paid = new Date("2026-11-10T00:00:00.000Z");
    const order = toOrder({ id: "rr-1", state: "paid", paid_at: paid, signed_at: "2026-11-09T12:00:00.000Z", payment_ref: "sub_1" });
    expect(order.paidAt).toBe("2026-11-10T00:00:00.000Z");
    expect(order.paidAt?.slice(0, 7)).toBe("2026-11");
    expect(order.signedAt).toBe("2026-11-09T12:00:00.000Z");
  });

  it("leaves text, numbers and nulls alone", () => {
    expect(textOf("2026-11-10")).toBe("2026-11-10");
    expect(textOf(3)).toBe("3");
    expect(textOf(null)).toBeNull();
  });
});
