import { beforeEach, describe, expect, it, vi } from "vitest";

const store = vi.hoisted(() => ({ getConnectedAccount: vi.fn(), saveConnectedAccount: vi.fn() }));
const v2 = vi.hoisted(() => ({ stripeV2: vi.fn() }));
vi.mock("@/lib/stripe-store", () => store);
vi.mock("@/lib/stripe", () => v2);

const { ensureConnectedAccount } = await import("@/lib/stripe-connect");
const { getStripeEntity } = await import("@/lib/stripe-entities");
// EXFCT collects on the platform for now, but can already onboard the civitas-group account it will switch to.
const exfct = getStripeEntity("rtfct")!;
const civitas = exfct;

describe("CIVITAS GROUP shares one connected account", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    store.getConnectedAccount.mockResolvedValue(null);
  });

  it("names the account CIVITAS GROUP LLC and tags EXFCT sales, collected on the platform for now", () => {
    expect(exfct).toMatchObject({ displayName: "CIVITAS GROUP LLC", platform: true, account: "civitas-group", productLine: "exfct" });
  });

  it("adopts the existing civitas-group account instead of creating a second one", async () => {
    v2.stripeV2.mockImplementation(async (_method: string, path: string) =>
      path.startsWith("/v2/core/accounts?limit=100")
        ? { ok: true, data: { data: [{ id: "acct_other", metadata: { entity: "rok-engines" } }], next_page_url: "/v2/core/accounts?page=2" } }
        : { ok: true, data: { data: [{ id: "acct_civitas", metadata: { entity: "civitas-group" } }], next_page_url: null } },
    );
    expect(await ensureConnectedAccount(civitas, "ops@example.com")).toEqual({ ok: true, accountId: "acct_civitas" });
    expect(store.saveConnectedAccount).toHaveBeenCalledWith("rtfct", "acct_civitas");
    expect(v2.stripeV2.mock.calls.every(([m]) => m === "GET")).toBe(true);
  });

  it("creates the shared account under the civitas-group identity when none exists", async () => {
    v2.stripeV2.mockImplementation(async (method: string) =>
      method === "GET" ? { ok: true, data: { data: [], next_page_url: null } } : { ok: true, data: { id: "acct_new" } },
    );
    expect(await ensureConnectedAccount(civitas, "ops@example.com")).toEqual({ ok: true, accountId: "acct_new" });
    const post = v2.stripeV2.mock.calls.find(([m]) => m === "POST")!;
    expect(post[2]).toMatchObject({ display_name: "CIVITAS GROUP LLC", metadata: { entity: "civitas-group" } });
    expect(post[3]).toBe("connected-account-civitas-group");
  });
});
