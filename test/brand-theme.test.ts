import { beforeEach, describe, expect, it, vi } from "vitest";
import { FALLBACK_CHROME, FALLBACK_THEME, chromeFromFeed, loadBrand, loadConnectBrand, resetFeedCache, salesUrlFromFeed, slugFromFeed, themeCss, themeFromFeed } from "@/lib/brand-theme";
import { storefrontForHost } from "@/lib/storefront";

const exfct = { ground: "#050505", text: "#FFFFFF", muted: "#8C8C8C", accent: "#C9A227", control: "#C9A227", controlText: "#050505" };
const chrome = { topMark: "https://brand.example/top.svg", bottomMark: "https://brand.example/bottom.svg", bottomHref: "https://civitasllc.com" };
const feed = { brands: [
  { slug: "rtfct", name: "EXFCT", legalName: "CIVITAS GROUP LLC", portal: { ...exfct, accent: "#D08A48" }, chrome },
  { slug: "bad", portal: { ...exfct, text: "red" }, chrome: { ...chrome, topMark: "javascript:alert(1)" } },
] };
const fetchFeed = vi.fn(async () => new Response(JSON.stringify(feed)));

beforeEach(() => resetFeedCache());

describe("connect brand theme", () => {
  it("resolves the feed slug from the storefront key", () => {
    expect(storefrontForHost("connect.rtfct.net").key).toBe("rtfct");
  });

  it("reads complete hex themes and https marks only", () => {
    expect(themeFromFeed(feed, "rtfct")?.accent).toBe("#D08A48");
    expect(themeFromFeed(feed, "bad")).toBeNull();
    expect(chromeFromFeed(feed, "rtfct")).toEqual({ name: "EXFCT", entity: "CIVITAS GROUP LLC", ...chrome });
    expect(chromeFromFeed(feed, "bad")).toBeNull();
  });

  it("emits RGB channels for the Tailwind tokens", () => {
    expect(themeCss(exfct)).toContain("--brand-ground:5 5 5;");
    expect(themeCss(exfct)).toContain("--brand-accent:201 162 39;");
  });

  it("keeps the last good feed through an outage, then falls back to the bundled EXFCT look", async () => {
    expect((await loadBrand("rtfct", fetchFeed as unknown as typeof fetch)).chrome.topMark).toBe(chrome.topMark);
    const down = vi.fn(async () => { throw new Error("offline"); });
    expect((await loadBrand("rtfct", down as unknown as typeof fetch)).chrome.topMark).toBe(chrome.topMark);
    resetFeedCache();
    expect(await loadBrand("rtfct", down as unknown as typeof fetch)).toEqual({ name: "EXFCT", theme: FALLBACK_THEME, chrome: FALLBACK_CHROME });
    const fail = vi.fn(async () => new Response("no", { status: 503 }));
    expect((await loadBrand("rtfct", fail as unknown as typeof fetch)).theme).toEqual(FALLBACK_THEME);
  });
});

describe("connect shell hosts", () => {
  const hosted = {
    brands: [
      { slug: "rtfct", name: "EXFCT" },
      { slug: "regulation-registry", name: "REGULATION REGISTRY" },
      { slug: "leavitt-haas", name: "LEAVITTHAAS", sites: { www: "leavitthaas.com" } },
      { slug: "bad-www", name: "X", sites: { www: "javascript:alert(1)" } },
    ],
    hosts: {
      "connect.leavitthaas.com": { slug: "leavitt-haas", tier: "connect", alias: false },
      "portal.leavitthaas.com": { slug: "leavitt-haas", tier: "portal", alias: false },
      "connect.regulation-registry.com": { slug: "regulation-registry", tier: "connect", alias: false },
    },
  };
  const f = vi.fn(async () => new Response(JSON.stringify(hosted))) as unknown as typeof fetch;

  it("reads only connect-tier hosts and safe www hosts", () => {
    expect(slugFromFeed(hosted, "Connect.LeavittHaas.com:443")).toBe("leavitt-haas");
    expect(slugFromFeed(hosted, "portal.leavitthaas.com")).toBeNull();
    expect(slugFromFeed({ hosts: "x" }, "connect.leavitthaas.com")).toBeNull();
    expect(salesUrlFromFeed(hosted, "leavitt-haas")).toBe("https://leavitthaas.com");
    expect(salesUrlFromFeed(hosted, "bad-www")).toBeNull();
  });

  it("sells only through live storefronts", async () => {
    const exfct = await loadConnectBrand("connect.exfct.com", f);
    expect(exfct.storefront?.key).toBe("rtfct");
    const rr = await loadConnectBrand("connect.regulation-registry.com", f);
    expect(rr.storefront?.key).toBe("regulation-registry");
    expect(rr.name).toBe("REGULATION REGISTRY");
    const lh = await loadConnectBrand("connect.leavitthaas.com", f);
    expect(lh.storefront).toBeNull();
    expect(lh.name).toBe("LEAVITTHAAS");
    expect(lh.chrome.name).toBe("LEAVITTHAAS");
    expect(lh.salesUrl).toBe("https://leavitthaas.com");
    const portalHost = await loadConnectBrand("portal.leavitthaas.com", f);
    expect(portalHost.storefront?.key).toBe("rtfct");
    const unknown = await loadConnectBrand("rtfct-connect.pages.dev", f);
    expect(unknown.storefront?.key).toBe("rtfct");
    expect(unknown.salesUrl).toBe("https://exfct.com");
  });
});
