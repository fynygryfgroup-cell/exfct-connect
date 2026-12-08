import { describe, expect, it } from "vitest";
import { parseOrderPreset } from "@/lib/order-preset";
import type { PublicPlanCatalogue } from "@/lib/public-plans";

const price = (code: string) => ({ code, amount: 1 });
const plan = (base: string) => ({ base, name: base, monthly: price(`${base}-monthly`), yearly: price(`${base}-yearly`) });
const addon = (base: string, eligible: string[]) => ({ ...plan(base), eligible, included: [] });

const catalogue = {
  record: [plan("firm")],
  clearance: [plan("firm-plus")],
  addons: [addon("forensic", ["firm", "firm-plus"]), addon("tribunal-std", ["firm-plus"])],
} as unknown as PublicPlanCatalogue;

describe("parseOrderPreset", () => {
  it("reads plan, interval, Clearance and eligible add-ons", () => {
    expect(parseOrderPreset("firm-plus-monthly", "forensic,tribunal-std,bogus", catalogue)).toEqual({
      base: "firm",
      clearance: true,
      interval: "monthly",
      addons: ["forensic", "tribunal-std"],
    });
  });

  it("drops add-ons the plan cannot take", () => {
    expect(parseOrderPreset("firm-yearly", "tribunal-std", catalogue).addons).toEqual([]);
  });

  it("ignores unknown or missing plans", () => {
    expect(parseOrderPreset("nope-monthly", "forensic", catalogue)).toEqual({});
    expect(parseOrderPreset(undefined, undefined, catalogue)).toEqual({});
  });
});
