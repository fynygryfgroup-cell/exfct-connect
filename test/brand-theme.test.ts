import { describe, expect, it, vi } from "vitest";
import { FALLBACK_CHROME, FALLBACK_THEME, chromeFromFeed, loadBrand, themeCss, themeFromFeed } from "@/lib/brand-theme";
import { storefrontForHost } from "@/lib/storefront";

const exfct = { ground: "#050505", text: "#FFFFFF", muted: "#8C8C8C", accent: "#C9A227", control: "#C9A227", controlText: "#050505" };
const chrome = { topMark: "https://brand.example/top.svg", bottomMark: "https://brand.example/bottom.svg", bottomHref: "https://civitasllc.com" };
const feed = { brands: [
  { slug: "rtfct", name: "EXFCT", legalName: "CIVITAS GROUP LLC", portal: { ...exfct, accent: "#D08A48" }, chrome },
  { slug: "bad", portal: { ...exfct, text: "red" }, chrome: { ...chrome, topMark: "javascript:alert(1)" } },
] };
const fetchFeed = vi.fn(async () => new Response(JSON.stringify(feed)));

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

  it("falls back to the bundled EXFCT look when the feed is down", async () => {
    expect((await loadBrand("rtfct", fetchFeed as unknown as typeof fetch)).chrome.topMark).toBe(chrome.topMark);
    const down = vi.fn(async () => { throw new Error("offline"); });
    expect(await loadBrand("rtfct", down as unknown as typeof fetch)).toEqual({ name: "EXFCT", theme: FALLBACK_THEME, chrome: FALLBACK_CHROME });
    const fail = vi.fn(async () => new Response("no", { status: 503 }));
    expect((await loadBrand("rtfct", fail as unknown as typeof fetch)).theme).toEqual(FALLBACK_THEME);
  });
});
