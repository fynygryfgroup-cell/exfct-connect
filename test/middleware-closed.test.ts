import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { closedConnectSlug, resetFeedCache } from "@/lib/brand-theme";
import { middleware } from "@/middleware";

const feed = {
  brands: [{ slug: "rtfct", name: "EXFCT" }, { slug: "leavitt-haas", name: "LEAVITTHAAS", sites: { www: "leavitthaas.com" } }],
  hosts: {
    "connect.leavitthaas.com": { slug: "leavitt-haas", tier: "connect", alias: false },
    "portal.leavitthaas.com": { slug: "leavitt-haas", tier: "portal", alias: false },
    "connect.exfct.com": { slug: "rtfct", tier: "connect", alias: false },
  },
};

const req = (host: string, path: string) => new NextRequest(`https://${host}${path}`, { headers: { host } });
const rewrittenTo = (res: Response) => res.headers.get("x-middleware-rewrite");

beforeEach(() => {
  resetFeedCache();
  vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify(feed))));
});
afterEach(() => vi.unstubAllGlobals());

describe("closed connect hosts", () => {
  it("names only feed connect hosts without a live storefront", async () => {
    expect(await closedConnectSlug("connect.leavitthaas.com")).toBe("leavitt-haas");
    expect(await closedConnectSlug("connect.exfct.com")).toBeNull();
    expect(await closedConnectSlug("portal.leavitthaas.com")).toBeNull();
    expect(await closedConnectSlug("rtfct-connect.pages.dev")).toBeNull();
  });

  it("rewrites every funnel route before a page runs", async () => {
    for (const path of ["/order?plan=record", "/legal/d1", "/checkout/d1", "/checkout", "/checkout/signed", "/access"]) {
      const target = rewrittenTo(await middleware(req("connect.leavitthaas.com", path)));
      expect(target, path).not.toBeNull();
      expect(new URL(target!).pathname, path).toBe("/not-taking-orders");
      expect(new URL(target!).search, path).toBe("");
    }
  });

  it("leaves live storefronts, other pages and unknown hosts alone", async () => {
    expect(rewrittenTo(await middleware(req("connect.exfct.com", "/order")))).toBeNull();
    expect(rewrittenTo(await middleware(req("connect.leavitthaas.com", "/api/health")))).toBeNull();
    expect(rewrittenTo(await middleware(req("rtfct-connect.pages.dev", "/order")))).toBeNull();
  });
});

describe("closed brand chrome", () => {
  it("a feed brand without marks shows its name, not the EXFCT wordmark", async () => {
    const { loadConnectBrand } = await import("@/lib/brand-theme");
    const b = await loadConnectBrand("connect.leavitthaas.com");
    expect(b.storefront).toBeNull();
    expect(b.chrome.name).toBe("LEAVITTHAAS");
    expect(b.chrome.topMark).toBe("");
    expect((await loadConnectBrand("connect.exfct.com")).chrome.topMark).not.toBe("");
  });
});
