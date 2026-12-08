import { describe, expect, it } from "vitest";
import { planDisplayName, resolveAddOn, resolveOnboardingPlan, resolveTribunalAddOn } from "@/lib/onboarding-plans";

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

  it("sells TRIBUNAL as an add-on on Firm and Enterprise plans, on the base plan's interval", () => {
    const firm = resolveOnboardingPlan("firm-plus-yearly")!;
    expect(resolveTribunalAddOn("tribunal-yearly", firm)).toBe("tribunal-yearly");
    expect(resolveTribunalAddOn("tribunal-monthly", firm)).toBeNull();
    expect(resolveTribunalAddOn("practice-yearly", firm)).toBeNull();
    expect(resolveTribunalAddOn("tribunal-monthly", resolveOnboardingPlan("enterprise-monthly")!)).toBe("tribunal-monthly");
    expect(resolveTribunalAddOn("tribunal-yearly", resolveOnboardingPlan("practice-plus-yearly")!)).toBeNull();
    expect(resolveTribunalAddOn("tribunal-yearly", resolveOnboardingPlan("sovereign-yearly")!)).toBeNull();
    expect(resolveOnboardingPlan("tribunal-yearly")).toBeNull();
  });

  it("includes TRIBUNAL with Sovereign plans only", () => {
    expect(resolveOnboardingPlan("sovereign-monthly")?.tribunalIncluded).toBe(true);
    expect(resolveOnboardingPlan("sovereign-plus-yearly")?.tribunalIncluded).toBe(true);
    expect(resolveOnboardingPlan("firm-plus-monthly")?.tribunalIncluded).toBe(false);
  });

  it("sells the 2026.2 add-on SKUs on their eligible tiers, on the plan's interval", () => {
    const firm = resolveOnboardingPlan("firm-monthly")!;
    const enterprise = resolveOnboardingPlan("enterprise-plus-yearly")!;
    const practice = resolveOnboardingPlan("practice-monthly")!;
    const emergent = resolveOnboardingPlan("emergent-monthly")!;
    expect(resolveTribunalAddOn("tribunal-std-monthly", firm)).toBe("tribunal-std-monthly");
    expect(resolveTribunalAddOn("tribunal-deep-monthly", firm)).toBeNull();
    expect(resolveTribunalAddOn("tribunal-deep-yearly", enterprise)).toBe("tribunal-deep-yearly");
    expect(resolveAddOn("forensic-monthly", firm)?.name).toBe("FORENSIC DISCOVERY MODULE");
    expect(resolveAddOn("forensic-yearly", enterprise)).toBeNull();
    expect(resolveAddOn("dedicated-infra-yearly", enterprise)?.sku).toBe("dedicated-infra");
    expect(resolveAddOn("internal-branding-monthly", practice)?.code).toBe("internal-branding-monthly");
    expect(resolveAddOn("internal-branding-monthly", emergent)).toBeNull();
    expect(resolveAddOn("internal-branding-yearly", practice)).toBeNull();
  });
});
