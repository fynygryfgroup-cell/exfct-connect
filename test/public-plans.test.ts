import { afterEach, describe, expect, it } from "vitest";
import { commitHref, parsePublicPlans } from "@/lib/public-plans";

const plan = (base: string, yearly: number) => ({
  base,
  name: base,
  fit: "",
  clearance: base.endsWith("-plus"),
  yearly: { code: `${base}-yearly`, amount: yearly },
  monthly: { code: `${base}-monthly`, amount: yearly / 10 },
});

describe("public plans", () => {
  afterEach(() => {
    delete process.env.RTFCT_SITE_URL;
  });

  it("accepts the exfct.com /api/plans shape", () => {
    const parsed = parsePublicPlans({ record: [plan("practice", 48000)], clearance: [plan("practice-plus", 83000)] });
    expect(parsed?.record[0]?.yearly.code).toBe("practice-yearly");
    expect(parsed?.clearance[0]?.monthly.amount).toBe(8300);
    expect(parsed?.addons).toEqual([]);
    const { clearance: _c, ...tribunal } = plan("tribunal", 12000);
    void _c;
    const priced = parsePublicPlans({ record: [plan("practice", 48000)], clearance: [], addons: [tribunal, { base: "bad" }] });
    expect(priced?.addons.map((a) => a.monthly.code)).toEqual(["tribunal-monthly"]);
    expect(priced?.addons[0]).toMatchObject({ eligible: [], included: [] });
    const scoped = parsePublicPlans({
      record: [plan("firm", 96000)],
      clearance: [],
      addons: [{ ...tribunal, eligible: ["firm", 3], included: ["sovereign"] }],
    });
    expect(scoped?.addons[0]).toMatchObject({ eligible: ["firm"], included: ["sovereign"] });
  });

  it("rejects malformed or empty catalogues", () => {
    expect(parsePublicPlans(null)).toBeNull();
    expect(parsePublicPlans({ record: [], clearance: [] })).toBeNull();
    expect(parsePublicPlans({ record: [{ base: "x" }], clearance: [] })).toBeNull();
  });

  it("hands off to the exfct.com commit checkout", () => {
    expect(commitHref("firm-plus-monthly")).toBe("https://exfct.com/commit?plan=firm-plus-monthly");
    process.env.RTFCT_SITE_URL = "https://rtfct-website-ar4.pages.dev/";
    expect(commitHref("firm-yearly")).toBe("https://rtfct-website-ar4.pages.dev/commit?plan=firm-yearly");
  });
});
