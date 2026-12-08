import { afterEach, describe, expect, it } from "vitest";
import { LEGAL_SCHEDULES, PRICING_SCHEDULE_NAME, STANDALONE_INSTRUMENTS, instrumentById, placeholderSchedules, selectSchedules } from "@/lib/legal";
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

  // Counsel supplies the text for these; until then they ship as marked placeholders.
  const COUNSEL_PENDING = new Set(["reseller-agreement", "mnda", "acceptable-use", "subprocessor-register", "pass-through-schedule"]);

  it("every schedule names Pricing Schedule 2026.2 and carries no dollar rates", () => {
    for (const s of [...LEGAL_SCHEDULES, ...STANDALONE_INSTRUMENTS]) {
      expect(s.text).toContain("Pricing Schedule Version 2026.2");
      expect(s.text).not.toMatch(/\$\s?\d/);
      if (COUNSEL_PENDING.has(s.id)) continue;
      expect(s.status).toBe("final");
      expect(s.text).not.toMatch(/PLACEHOLDER|COUNSEL|draft/i);
    }
  });

  it("ships the MNDA and reseller agreement as marked, non-binding placeholders", () => {
    for (const id of COUNSEL_PENDING) {
      const s = instrumentById(id)!;
      expect(s.status).toBe("placeholder");
      expect(s.text).toContain("[PLACEHOLDER - OPERATOR-SUPPLIED LEGAL TEXT REQUIRED - NOT BINDING]");
    }
    expect(LEGAL_SCHEDULES.map((s) => s.id).slice(0, 6)).toEqual(["A", "B", "C", "D", "E", "F"]);
    expect(LEGAL_SCHEDULES.some((s) => s.id === "mnda")).toBe(false);
  });

  it("attaches the reseller agreement to white-label deals only when the reseller option is set", () => {
    expect(selectSchedules({ ...base, reseller: true })).toEqual(["A", "E", "F", "reseller-agreement"]);
    const wl = order({ planCode: "sovereign-white-label-yearly", interval: "yearly", whiteLabel: true });
    expect(schedulesForDeal(wl)).not.toContain("reseller-agreement");
    expect(schedulesForDeal({ ...wl, options: { reseller: true } })).toContain("reseller-agreement");
    expect(schedulesForDeal(order({ options: { reseller: true } }))).not.toContain("reseller-agreement");
    expect(placeholderSchedules(schedulesForDeal({ ...wl, options: { reseller: true } }))).toEqual(["reseller-agreement"]);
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
