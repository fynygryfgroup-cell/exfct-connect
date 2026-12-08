import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/prisma", () => ({ prisma: {} }));
vi.mock("@/lib/interceptor-tenant", () => ({}));
import { BUILDER, builderOrderForm, builderPlanCode, builderSignedCopy } from "@/lib/builder";
import { resolveOnboardingPlan } from "@/lib/onboarding-plans";
import { SANDBOX, sandboxTenantId, sandboxWindow } from "@/lib/sandbox";
import { tenantDomainFromEmail } from "@/lib/tenant-domain";

describe("sandbox", () => {
  it("runs 240 h then 24 h read-only", () => {
    const w = sandboxWindow(new Date("2026-12-08T00:00:00.000Z"));
    expect(w.expiresAt).toBe("2026-12-18T00:00:00.000Z");
    expect(w.graceEndsAt).toBe("2026-12-19T00:00:00.000Z");
    expect(SANDBOX.includedRegistryChecks).toBe(10_000);
  });

  it("names tenants within Clearance's 3-40 character rule, stable per domain", async () => {
    const id = await sandboxTenantId("a-very-long-company-domain-name.example.co.uk");
    expect(id).toMatch(/^sbx-[a-z0-9-]+-[0-9a-f]{8}$/);
    expect(id.length).toBeLessThanOrEqual(40);
    expect(await sandboxTenantId("a-very-long-company-domain-name.example.co.uk")).toBe(id);
  });

  it("refuses consumer mail domains", () => {
    expect(tenantDomainFromEmail("someone@gmail.com")).toBeNull();
    expect(tenantDomainFromEmail("someone@yahoo.com")).toBeNull();
    expect(tenantDomainFromEmail("ops@acme.io")).toBe("acme.io");
  });
});

describe("builder", () => {
  it("is a self-serve plan in the deal pipeline", () => {
    for (const interval of ["monthly", "yearly"] as const) {
      const plan = resolveOnboardingPlan(builderPlanCode(interval));
      expect(plan?.selfServe).toBe(true);
      expect(plan?.base).toBe("builder");
    }
    expect(resolveOnboardingPlan("emergent-monthly")?.selfServe).toBe(false);
  });

  it("seals the order form, MSA and signature record together", () => {
    const form = builderOrderForm({ company: "Acme", interval: "monthly", amountCents: 29900, orderId: "d1", date: "2026-12-08" });
    expect(form).toContain("$299 per month");
    expect(form).toContain(`${BUILDER.retentionDays}-day rolling retention; no WORM lock`);
    expect(form).toContain("US-FED only");
    const copy = builderSignedCopy(form, "https://connect.exfct.com/legal/msa", {
      signerName: "A", signerTitle: "CTO", email: "a@acme.io", signedAt: "2026-12-08T00:00:00Z", ip: "1.2.3.4", userAgent: "ua",
    }, "d1");
    expect(copy.indexOf("EXFCT BUILDER ORDER FORM")).toBeLessThan(copy.indexOf("MASTER SERVICES AGREEMENT VERSION 2.6"));
    expect(copy.trimEnd().endsWith("Browser: ua")).toBe(true);
  });
});
