import { beforeEach, describe, expect, it, vi } from "vitest";

const suspendTenant = vi.fn(async () => ({ ok: true as const }));
const mailClearanceUsage = vi.fn(async () => "sent");
const startOverageNotice = vi.fn(async () => undefined);
const queryRaw = vi.fn(async () => [{ id: "deal-1" }]);

vi.mock("@/lib/interceptor-tenant", () => ({ suspendTenant }));
vi.mock("@/lib/lifecycle-mail", () => ({ mailClearanceUsage }));
vi.mock("@/lib/portal-infra", () => ({ startOverageNotice }));
vi.mock("@/lib/prisma", () => ({ prisma: { $queryRaw: queryRaw } }));

const { handleClearanceEvent, parseClearanceEvent } = await import("@/lib/clearance-events");
const { limitsFromCatalogue } = await import("@/lib/clearance-limits");

const usage = (tenant: string, threshold: number) => ({ type: "usage-threshold" as const, tenant, period: "2026-12", meter: "requests", threshold, used: threshold * 10, limit: 1000 });

describe("Clearance usage events", () => {
  beforeEach(() => vi.clearAllMocks());

  it("rejects malformed events", () => {
    expect(parseClearanceEvent({ type: "usage-threshold", tenant: "acme", meter: "agents", threshold: 80, used: 1, limit: 1, period: "p" })).toBeNull();
    expect(parseClearanceEvent({ type: "usage-threshold", tenant: "Bad Tenant", meter: "requests", threshold: 80, used: 1, limit: 1, period: "p" })).toBeNull();
    expect(parseClearanceEvent({ type: "other", tenant: "acme" })).toBeNull();
    expect(parseClearanceEvent(usage("acme-1", 80))).toEqual(usage("acme-1", 80));
  });

  it("80 % mails a warning and starts no notice", async () => {
    expect(await handleClearanceEvent(usage("acme-1", 80))).toBe("usage_80:sent");
    expect(mailClearanceUsage).toHaveBeenCalledWith("deal-1", expect.objectContaining({ threshold: 80 }));
    expect(startOverageNotice).not.toHaveBeenCalled();
    expect(suspendTenant).not.toHaveBeenCalled();
  });

  it("150 % starts the 30-day notice but never suspends directly", async () => {
    expect(await handleClearanceEvent(usage("acme-1", 150))).toBe("usage_150:sent");
    expect(startOverageNotice).toHaveBeenCalledWith("deal-1", expect.any(Date));
    expect(suspendTenant).not.toHaveBeenCalled();
  });

  it("a Sandbox is paused at 100 %, warned below it", async () => {
    expect(await handleClearanceEvent(usage("sbx-acme-1234abcd", 80))).toBe("sandbox_warning");
    expect(suspendTenant).not.toHaveBeenCalled();
    expect(await handleClearanceEvent(usage("sbx-acme-1234abcd", 100))).toBe("sandbox_capped");
    expect(suspendTenant).toHaveBeenCalledWith("sbx-acme-1234abcd");
  });

  it("an unknown tenant is ignored", async () => {
    queryRaw.mockResolvedValueOnce([]);
    expect(await handleClearanceEvent(usage("ghost", 80))).toBe("no_deal");
  });
});

describe("plan limits", () => {
  const plan = (base: string, quotas: Record<string, unknown>) => ({ base, name: base, fit: "", clearance: false, monthly: { code: `${base}-monthly`, amount: 1 }, yearly: { code: `${base}-yearly`, amount: 10 }, quotas });
  const catalogue = {
    record: [plan("emergent", { recordRequests: 250000, tokens: 500000000, registryChecks: 250000 }), plan("sovereign", { recordRequests: "Custom / Negotiated", tokens: "Dedicated Pool", registryChecks: "Dedicated Pool" })],
    clearance: [],
    addons: [],
  };

  it("maps catalogue quotas to Clearance limits for either interval", () => {
    expect(limitsFromCatalogue(catalogue, "emergent-yearly")).toEqual({ requests: 250000, tokens: 500000000, registry: 250000 });
    expect(limitsFromCatalogue(catalogue, "emergent-monthly")).toEqual({ requests: 250000, tokens: 500000000, registry: 250000 });
  });

  it("negotiated pools get no fixed limit; unknown plans get none", () => {
    expect(limitsFromCatalogue(catalogue, "sovereign-monthly")).toEqual({});
    expect(limitsFromCatalogue(catalogue, "nope")).toBeUndefined();
  });
});
