/**
 * End-to-end walk of one deal through every v1.0 state against a local D1
 * (migrations 0001-0011 applied by wrangler) with LibreSign, Lago, R2, Stripe
 * and the provisioner unset. Each stage must stop and record its error.
 *
 *   D1_LOCAL_SQLITE=<path to miniflare .sqlite> pnpm vitest run test/onboarding-fail-closed.test.ts
 */
import { beforeAll, describe, expect, it, vi } from "vitest";

vi.mock("@cloudflare/next-on-pages", () => ({ getOptionalRequestContext: () => undefined }));

const sqlite = process.env.D1_LOCAL_SQLITE;
const UNSET = [
  "NEXTCLOUD_BASE_URL",
  "NEXTCLOUD_SIGNING_USERNAME",
  "NEXTCLOUD_SIGNING_APP_PASSWORD",
  "LAGO_API_KEY",
  "LAGO_WEBHOOK_HMAC_KEY",
  "ATLAS1_PROVISION_WEBHOOK_URL",
  "R2_AGREEMENTS_BUCKET_NAME",
  "STRIPE_SECRET_KEY",
  "STRIPE_WEBHOOK_SECRET",
];

describe.skipIf(!sqlite)("onboarding fails closed at every stage (local D1)", () => {
  let mod: {
    store: typeof import("@/lib/onboarding-store");
    adv: typeof import("@/lib/onboarding-advance");
    prisma: typeof import("@/lib/prisma")["prisma"];
  };
  const dealId = crypto.randomUUID();
  const state = async () => (await mod.store.getDeal(dealId))!;

  beforeAll(async () => {
    process.env.DATABASE_URL = `file:${sqlite}`;
    for (const k of UNSET) delete process.env[k];
    mod = {
      store: await import("@/lib/onboarding-store"),
      adv: await import("@/lib/onboarding-advance"),
      prisma: (await import("@/lib/prisma")).prisma,
    };
  });

  it("initiate refuses placeholder schedules, then refuses without LibreSign", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("offline")));
    const { initiateDeal } = await import("@/lib/onboarding-initiate");
    const body = { planCode: "firm-plus-yearly", planName: "Firm+", amountCents: 100, company: "Acme", contactName: "Ada", contactEmail: "ada@acme-corp.com" };
    const r1 = await initiateDeal(body, "http://localhost");
    expect(r1.status).toBe(503);
    expect(await r1.json()).toMatchObject({ error: "schedules_not_final" });
    process.env.ALLOW_PLACEHOLDER_SCHEDULES = "1";
    const r2 = await initiateDeal(body, "http://localhost");
    expect(r2.status).toBe(501);
    expect(await r2.json()).toMatchObject({ error: "signing_not_configured" });
    vi.unstubAllGlobals();
  });

  it("walks plan_configured -> ... -> provisioning_pending, recording each stage error", async () => {
    await mod.store.insertDeal({
      id: dealId,
      planCode: "firm-plus-yearly",
      planName: "Firm+",
      amountCents: 100,
      interval: "yearly",
      connectTierId: "advanced",
      whiteLabel: false,
      company: "Acme",
      contactName: "Ada",
      contactEmail: "ada@acme-corp.com",
      leadJson: "{}",
    });
    expect((await state()).state).toBe("plan_configured");

    await mod.store.markSchedulesAssembled(dealId, 1, "file-uuid", "sign-uuid", ["A", "B", "D", "E", "F"]);
    let d = await state();
    expect(d.state).toBe("schedules_assembled");
    expect(d.schedules).toEqual(["A", "B", "D", "E", "F"]);
    await mod.adv.advance(d);
    d = await state();
    expect(d).toMatchObject({ state: "schedules_assembled", error: "libresign_not_configured" });

    // LibreSign reports signed but R2 is unset: the packet cannot be sealed, so the deal holds.
    process.env.NEXTCLOUD_BASE_URL = "https://cloud.test";
    process.env.NEXTCLOUD_SIGNING_USERNAME = "u";
    process.env.NEXTCLOUD_SIGNING_APP_PASSWORD = "p";
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(new Response(JSON.stringify({ ocs: { meta: { statuscode: 200 }, data: { status: 3, signers: [{ signed: "2026-01-01" }] } } }))),
    );
    await mod.adv.advance(d);
    vi.unstubAllGlobals();
    for (const k of ["NEXTCLOUD_BASE_URL", "NEXTCLOUD_SIGNING_USERNAME", "NEXTCLOUD_SIGNING_APP_PASSWORD"]) delete process.env[k];
    d = await state();
    expect(d).toMatchObject({ state: "schedules_assembled", error: "r2_agreements_not_configured" });
    expect(await mod.adv.capturePayment(dealId, "manual", "early")).toBe(false);

    // Signature sealed (as the seal step would after R2 succeeded).
    await mod.store.markLibresignExecuted(dealId);
    d = await state();
    await mod.adv.advance(d);
    d = await state();
    expect(d).toMatchObject({ state: "libresign_executed", error: "lago_not_configured" });

    // Payment capture (manual mark-paid), then provisioning runs and fails closed.
    expect(await mod.adv.capturePayment(dealId, "manual", "wire-123")).toBe(true);
    d = await state();
    expect(d).toMatchObject({ state: "provisioning_pending", error: "provisioner_not_configured", paymentMethod: "manual" });
    expect(await mod.adv.capturePayment(dealId, "manual", "wire-123")).toBe(false);
    await mod.adv.advance(d);
    expect((await state()).state).toBe("provisioning_pending");
    expect(await mod.store.listAdvanceableDealIds()).toContain(dealId);
  });

  it("payment webhooks refuse when unconfigured", async () => {
    const stripe = await import("@/app/api/stripe/webhook/route");
    const lago = await import("@/app/api/lago/webhook/route");
    const req = () => new Request("http://localhost/x", { method: "POST", body: "{}" });
    expect((await stripe.POST(req())).status).toBe(503);
    expect((await lago.POST(req())).status).toBe(503);
  });
});
