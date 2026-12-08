import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { issueTenantKey } from "@/lib/interceptor-tenant";
import { createSignatureRequest } from "@/lib/libresign";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

describe("issueTenantKey", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    process.env.RTFCT_INTERCEPTOR_URL = "https://interceptor.test";
    process.env.RTFCT_INTERCEPTOR_ADMIN_KEY = "admin";
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  const run = async () => {
    const p = issueTenantKey("acme-1");
    await vi.runAllTimersAsync();
    return p;
  };

  it("retries after a transient 5xx and returns the second key", async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(json({}, 503)).mockResolvedValueOnce(json({ key: "k2" }));
    vi.stubGlobal("fetch", fetchMock);
    expect(await run()).toEqual({ ok: true, key: "k2" });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("retries after a network error", async () => {
    const fetchMock = vi.fn().mockRejectedValueOnce(new TypeError("network")).mockResolvedValueOnce(json({ key: "k2" }));
    vi.stubGlobal("fetch", fetchMock);
    expect(await run()).toEqual({ ok: true, key: "k2" });
  });

  it("gives up after three failures", async () => {
    const fetchMock = vi.fn().mockResolvedValue(json({}, 500));
    vi.stubGlobal("fetch", fetchMock);
    expect(await run()).toEqual({ ok: false, error: "interceptor:500" });
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it("does not retry a 4xx", async () => {
    const fetchMock = vi.fn().mockResolvedValue(json({}, 404));
    vi.stubGlobal("fetch", fetchMock);
    expect(await run()).toEqual({ ok: false, error: "interceptor:404" });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});

describe("createSignatureRequest", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("places the signature field without resending the signer", async () => {
    const ok = (data: unknown) => json({ ocs: { meta: { statuscode: 200 }, data } });
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(ok({ id: 7, uuid: "u", signers: [{ sign_request_uuid: "s", signRequestId: 9 }] }))
      .mockResolvedValueOnce(ok({}));
    vi.stubGlobal("fetch", fetchMock);
    await createSignatureRequest(
      { baseUrl: "https://nc.test", username: "u", appPassword: "p" },
      {
        name: "Order Form",
        pdfBase64: "JVBERi0=",
        signerEmail: "ann@acme.com",
        signerName: "Ann",
        signatureBox: { page: 1, left: 1, top: 1, width: 10, height: 5 },
      },
    );
    expect(fetchMock).toHaveBeenCalledTimes(2);
    const [, create] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(JSON.parse(String(create.body)).signers[0].notify).toBe(0);
    const [, patch] = fetchMock.mock.calls[1] as [string, RequestInit];
    expect(patch.method).toBe("PATCH");
    const body = JSON.parse(String(patch.body));
    expect(body.signers).toBeUndefined();
    expect(body.visibleElements[0].signRequestId).toBe(9);
  });
});
