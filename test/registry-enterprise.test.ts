import { describe, expect, it, vi } from "vitest";
vi.mock("@/lib/prisma", () => ({ prisma: {} }));
import { hmacSha256Hex } from "@/lib/edge-crypto";
import { mercury, verifyMercurySignature } from "@/lib/mercury";
import { dunningTarget, type Invoice } from "@/lib/registry-billing";
import { addMonths, enterpriseOrderForm, feePeriod, invoiceNumber, overageCents } from "@/lib/registry-enterprise";
import { signedCopy } from "@/lib/registry-orders";

const inv = (o: Partial<Invoice>): Invoice => ({
  number: "RR-X-F001", orderId: "rr-1", kind: "fee", seq: 1, periodStart: "2026-12-03", periodEnd: "2027-01-02",
  amountCents: 250_000, quantity: 1, invoiceDate: "2026-12-03", dueDate: "2027-01-02", mercuryId: "m", status: "sent",
  paidAt: null, noticeAt: null, ...o,
});

describe("standard Enterprise billing", () => {
  it("bills $30,000 once a year or $2,500 on the same day each month, without drift", () => {
    expect(feePeriod("annual", "2026-12-03", 1)).toEqual({ start: "2026-12-03", end: "2027-12-02", amountCents: 3_000_000 });
    expect(feePeriod("annual", "2026-12-03", 2).start).toBe("2027-12-03");
    expect(feePeriod("monthly", "2026-12-03", 1)).toEqual({ start: "2026-12-03", end: "2027-01-02", amountCents: 250_000 });
    expect(feePeriod("monthly", "2027-01-31", 2).start).toBe("2027-02-28");
    expect(feePeriod("monthly", "2027-01-31", 3).start).toBe("2027-03-31");
    expect(addMonths("2028-01-31", 1)).toBe("2028-02-29");
  });

  it("numbers invoices per order so a retry cannot bill twice", () => {
    expect(invoiceNumber("rr-1a2b3c4d-5e6f-4a7b-8c9d-0e1f2a3b4c5d", "F001")).toBe("RR-1A2B3C4D-5E6F-F001");
  });

  it("charges $5 per started 1,000 requests above 500,000", () => {
    expect(overageCents(500_000)).toEqual({ units: 0, cents: 0 });
    expect(overageCents(500_001)).toEqual({ units: 1, cents: 500 });
    expect(overageCents(612_000)).toEqual({ units: 112, cents: 56_000 });
  });

  it("puts the cadence, fees and payment terms in the signed Order Form", () => {
    const form = enterpriseOrderForm({ company: "Acme", cadence: "annual", termStart: "2026-12-03" });
    expect(form).toContain("$30,000 for the 12-month term, invoiced upfront on 2026-12-03.");
    expect(enterpriseOrderForm({ company: "Acme", cadence: "monthly", termStart: "2026-12-03" })).toContain("$2,500 a month");
    const copy = signedCopy("MSA", { signerName: "J", signerTitle: "CTO", company: "Acme", email: "j@acme.com", signedAt: "t", ip: "i", userAgent: "u", msaVersion: "1.0", msaSha256: "ab" }, "rr-1", form);
    expect(copy.indexOf("ORDER FORM")).toBeLessThan(copy.indexOf("ELECTRONIC SIGNATURE RECORD"));
    expect(copy).toContain("Order Form: included above");
  });

  it("applies MSA 5.5: notice after 15 days, read-only 7 days after notice, revoked after 30", () => {
    expect(dunningTarget([inv({})], "2027-01-17")).toEqual({ status: "active", notify: [] });
    expect(dunningTarget([inv({})], "2027-01-18").notify).toHaveLength(1);
    expect(dunningTarget([inv({ noticeAt: "2027-01-18T10:00:00Z" })], "2027-01-24").status).toBe("active");
    expect(dunningTarget([inv({ noticeAt: "2027-01-18T10:00:00Z" })], "2027-01-25").status).toBe("read-only");
    expect(dunningTarget([inv({ noticeAt: "2027-01-18T10:00:00Z" })], "2027-02-02").status).toBe("revoked");
    expect(dunningTarget([inv({ status: "paid", noticeAt: "2027-01-18T10:00:00Z" })], "2027-02-02").status).toBe("active");
  });

  it("verifies Mercury-Signature over `${t}.${body}` within five minutes", async () => {
    const t = 1_796_000_000;
    const sig = await hmacSha256Hex("whsec", `${t}.{"a":1}`);
    expect(await verifyMercurySignature("whsec", `t=${t},v1=${sig}`, '{"a":1}', t * 1000)).toBe(true);
    expect(await verifyMercurySignature("whsec", `t=${t},v1=${sig}`, '{"a":2}', t * 1000)).toBe(false);
    expect(await verifyMercurySignature("whsec", `t=${t},v1=${sig}`, '{"a":1}', (t + 301) * 1000)).toBe(false);
  });

  it("sends only Accounts Receivable paths to the relay", async () => {
    process.env.MERCURY_RELAY_URL = "https://relay.test/x";
    process.env.MERCURY_RELAY_TOKEN = "t";
    const calls: unknown[] = [];
    const f = (async (_u: string, init: RequestInit) => {
      calls.push(JSON.parse(String(init.body)));
      return new Response(JSON.stringify({ status: 200, body: { id: "c1" } }));
    }) as unknown as typeof fetch;
    expect((await mercury("GET", "/accounts", undefined, f)).ok).toBe(false);
    expect((await mercury("POST", "/transfer", {}, f)).ok).toBe(false);
    const ok = await mercury<{ id: string }>("POST", "/ar/customers", { name: "Acme" }, f);
    expect(ok.ok && ok.body.id).toBe("c1");
    expect(calls).toEqual([{ method: "POST", path: "/ar/customers", body: { name: "Acme" } }]);
  });
});
