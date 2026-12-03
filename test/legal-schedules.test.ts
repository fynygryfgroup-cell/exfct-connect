import { afterEach, describe, expect, it } from "vitest";
import { LEGAL_SCHEDULES, PRICING_SCHEDULE_NAME, placeholderSchedules, selectSchedules } from "@/lib/legal";
import { buildOrderFormText, buildPacketText, schedulesForDeal, type OrderFormInput } from "@/lib/onboarding-contract";

const base = { interceptor: false, tribunal: false, annualOrBundle: false, forensic: false, dedicatedInfra: false, retentionDays: 1095 };

const order = (over: Partial<OrderFormInput> = {}): OrderFormInput => ({
  dealId: "d1",
  company: "Acme",
  contactName: "Ada",
  contactEmail: "ada@acme.com",
  planName: "Firm",
  planCode: "firm-monthly",
  amountCents: 100,
  interval: "monthly",
  whiteLabel: false,
  createdAt: "2026-01-01T00:00:00Z",
  ...over,
});

describe("legal schedules", () => {
  afterEach(() => {
    delete process.env.STRIPE_SECRET_KEY;
    delete process.env.STRIPE_WEBHOOK_SECRET;
  });

  it("every schedule names Pricing Schedule 2026.1 and carries no dollar rates", () => {
    for (const s of LEGAL_SCHEDULES) {
      expect(s.text).toContain("Pricing Schedule Version 2026.1");
      expect(s.text).not.toMatch(/\$\s?\d/);
      expect(s.status).toBe("final");
      expect(s.text).not.toMatch(/PLACEHOLDER|COUNSEL|draft/i);
    }
  });

  it("always attaches A, E, F and adds the conditional schedules", () => {
    expect(selectSchedules(base)).toEqual(["A", "E", "F"]);
    expect(
      selectSchedules({ interceptor: true, tribunal: true, annualOrBundle: true, forensic: true, dedicatedInfra: true, retentionDays: 1096 }),
    ).toEqual(["A", "B", "C", "D", "E", "F", "rider-forensic", "rider-dedicated-infra", "rider-extended-retention"]);
    expect(selectSchedules({ ...base, retentionDays: 1095 })).not.toContain("rider-extended-retention");
  });

  it("derives schedules from the plan: Clearance -> B, yearly -> D, included TRIBUNAL -> C", () => {
    expect(schedulesForDeal(order({ planCode: "firm-plus-yearly", interval: "yearly" }))).toEqual(["A", "B", "D", "E", "F"]);
    expect(schedulesForDeal(order({ planCode: "sovereign-monthly" }))).toContain("C");
    expect(schedulesForDeal(order({ addons: [{ name: "TRIBUNAL", code: "tribunal-monthly", amountCents: 1 }] }))).toContain("C");
  });

  it("packet text is Order Form + MSA + schedules; no schedule is a placeholder", () => {
    const { text, schedules } = buildPacketText(order());
    expect(schedules).toEqual(["A", "E", "F"]);
    expect(text).toContain("SCHEDULE A");
    expect(text).toContain(PRICING_SCHEDULE_NAME);
    expect(placeholderSchedules(schedules)).toEqual([]);
  });

  it("keeps the no-card-processor billing text unless Stripe is configured", () => {
    expect(buildOrderFormText(order())).toContain("No card processor is used");
    process.env.STRIPE_SECRET_KEY = "sk_test_x";
    process.env.STRIPE_WEBHOOK_SECRET = "whsec_x";
    const text = buildOrderFormText(order());
    expect(text).not.toContain("No card processor is used");
    expect(text).toContain("card or ACH debit through Stripe");
  });
});
