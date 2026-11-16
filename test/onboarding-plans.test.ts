import { describe, expect, it } from "vitest";
import { planDisplayName, resolveOnboardingPlan, resolveTribunalAddOn } from "@/lib/onboarding-plans";

describe("onboarding plans", () => {
  it("resolves the 2026 catalogue (dash codes) onto Connect tiers", () => {
    const p = resolveOnboardingPlan("practice-plus-yearly");
    expect(p).toMatchObject({ base: "practice-plus", interval: "yearly", connectTierId: "foundation", interceptor: true, whiteLabel: false });
    expect(planDisplayName(p!)).toBe("Practice+ — Yearly");
    expect(resolveOnboardingPlan("sovereign-monthly")?.connectTierId).toBe("sovereign_vault");
    expect(resolveOnboardingPlan("enterprise-yearly")?.interceptor).toBe(false);
  });

  it("keeps legacy codes resolvable and white label yearly-only", () => {
    expect(resolveOnboardingPlan("community_s_monthly")?.connectTierId).toBe("foundation");
    expect(resolveOnboardingPlan("sovereign-white-label-yearly")?.whiteLabel).toBe(true);
    expect(resolveOnboardingPlan("sovereign-white-label-monthly")).toBeNull();
    expect(resolveOnboardingPlan("unknown-yearly")).toBeNull();
  });

  it("sells TRIBUNAL only as an add-on on the base plan's interval", () => {
    expect(resolveTribunalAddOn("tribunal-yearly", "yearly")).toBe("tribunal-yearly");
    expect(resolveTribunalAddOn("tribunal-monthly", "yearly")).toBeNull();
    expect(resolveTribunalAddOn("practice-yearly", "yearly")).toBeNull();
    expect(resolveOnboardingPlan("tribunal-yearly")).toBeNull();
  });
});
