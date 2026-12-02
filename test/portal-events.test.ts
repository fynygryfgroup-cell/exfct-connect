import { afterEach, describe, expect, it, vi } from "vitest";
import { portalEventSignature, portalEventsConfig, sendPortalEvent } from "@/lib/portal-events";
import { hmacSha256Hex } from "@/lib/edge-crypto";

afterEach(() => {
  delete process.env.PORTAL_EVENTS_URL;
  delete process.env.PORTAL_EVENTS_SECRET;
});

describe("portal events", () => {
  it("sends nothing until the portal is configured", async () => {
    const fetchImpl = vi.fn();
    expect(await sendPortalEvent("deal.paid", { dealId: "d1" }, fetchImpl as unknown as typeof fetch)).toEqual({ ok: true, sent: false });
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("accepts an https scheme in any case", () => {
    process.env.PORTAL_EVENTS_URL = "HTTPS://portal.example/x";
    process.env.PORTAL_EVENTS_SECRET = "s";
    expect(portalEventsConfig()).not.toBeNull();
  });

  it("never sends to a plaintext endpoint", async () => {
    process.env.PORTAL_EVENTS_URL = "http://portal.example/x";
    process.env.PORTAL_EVENTS_SECRET = "s";
    const fetchImpl = vi.fn();
    expect(await sendPortalEvent("deal.paid", { dealId: "d1" }, fetchImpl as unknown as typeof fetch)).toEqual({ ok: true, sent: false });
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("signs `${t}.${body}` with a deterministic event id", async () => {
    process.env.PORTAL_EVENTS_URL = "https://portal.example/api/internal/connect-events";
    process.env.PORTAL_EVENTS_SECRET = "test-secret-not-real";
    const fetchImpl = vi.fn(async () => new Response("{}", { status: 200 }));
    expect(await sendPortalEvent("deal.paid", { dealId: "d1" }, fetchImpl as unknown as typeof fetch)).toEqual({ ok: true, sent: true });
    const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    const body = String(init.body);
    expect(url).toBe("https://portal.example/api/internal/connect-events");
    expect(JSON.parse(body)).toMatchObject({ id: "deal.paid:d1", type: "deal.paid", data: { dealId: "d1" } });
    const header = (init.headers as Record<string, string>)["x-connect-signature"] ?? "";
    const t = Number(/t=(\d+)/.exec(header)?.[1]);
    expect(header).toBe(`t=${t},v1=${await hmacSha256Hex("test-secret-not-real", `${t}.${body}`)}`);
    expect(await portalEventSignature("test-secret-not-real", body, t)).toBe(header);
  });

  it("reports portal rejections and network failures so the stage retries", async () => {
    process.env.PORTAL_EVENTS_URL = "https://portal.example/x";
    process.env.PORTAL_EVENTS_SECRET = "s";
    const rejected = vi.fn(async () => new Response("", { status: 401 }));
    expect(await sendPortalEvent("deal.signed", { dealId: "d1" }, rejected as unknown as typeof fetch)).toEqual({ ok: false, error: "portal_events:401" });
    const down = vi.fn(async () => {
      throw new Error("offline");
    });
    expect(await sendPortalEvent("deal.signed", { dealId: "d1" }, down as unknown as typeof fetch)).toEqual({ ok: false, error: "portal_events:offline" });
  });
});
