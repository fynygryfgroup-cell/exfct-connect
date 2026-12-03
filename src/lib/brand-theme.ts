/**
 * Screen theme and frame marks from the Brand Center feed (brand.fynygryfgroup.com/brands.json).
 * The host picks the storefront (storefrontForHost), whose `key` is the feed slug;
 * the brand's `portal` and `chrome` blocks supply colours and marks, and EXFCT is the fallback.
 */
export const BRAND_FEED_URL = "https://brand.fynygryfgroup.com/brands.json";
const FEED_TIMEOUT_MS = 1500;

export type PortalTheme = { ground: string; text: string; muted: string; accent: string; control: string; controlText: string };

export const FALLBACK_THEME: PortalTheme = {
  ground: "#050505",
  text: "#FFFFFF",
  muted: "#8C8C8C",
  accent: "#C9A227",
  control: "#C9A227",
  controlText: "#050505",
};

const KEYS = Object.keys(FALLBACK_THEME) as (keyof PortalTheme)[];
const HEX = /^#[0-9a-fA-F]{6}$/;

export function themeFromFeed(feed: unknown, slug: string): PortalTheme | null {
  const brands = (feed as { brands?: unknown })?.brands;
  if (!Array.isArray(brands)) return null;
  const portal = (brands.find((b) => (b as { slug?: unknown })?.slug === slug) as { portal?: Record<string, unknown> } | undefined)?.portal;
  if (!portal || !KEYS.every((k) => typeof portal[k] === "string" && HEX.test(portal[k] as string))) return null;
  return Object.fromEntries(KEYS.map((k) => [k, portal[k] as string])) as PortalTheme;
}

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(" ");

export function themeCss(t: PortalTheme): string {
  return `:root{--brand-ground:${rgb(t.ground)};--brand-text:${rgb(t.text)};--brand-muted:${rgb(t.muted)};--brand-accent:${rgb(t.accent)};--brand-control:${rgb(t.control)};--brand-control-text:${rgb(t.controlText)};}\n`;
}

export const FALLBACK_NAME = "EXFCT";

export function nameFromFeed(feed: unknown, slug: string): string | null {
  const brands = (feed as { brands?: unknown })?.brands;
  if (!Array.isArray(brands)) return null;
  const name = (brands.find((b) => (b as { slug?: unknown })?.slug === slug) as { name?: unknown } | undefined)?.name;
  return typeof name === "string" && name.trim() ? name.trim() : null;
}

/** Frame marks and IP-notice entity for the brand (feed `chrome` block and `legalName`). */
export type BrandChrome = { name: string; entity: string; topMark: string; bottomMark: string; bottomHref: string };

export const FALLBACK_CHROME: BrandChrome = {
  name: FALLBACK_NAME,
  entity: "CIVITAS GROUP LLC",
  topMark: "/RFT-wordmark-white.svg",
  bottomMark: "/CIV-wordmark-white.svg",
  bottomHref: "https://civitasllc.com",
};

const HTTPS = /^https:\/\/[^\s"'()<>]+$/;

export function chromeFromFeed(feed: unknown, slug: string): BrandChrome | null {
  const brands = (feed as { brands?: unknown })?.brands;
  if (!Array.isArray(brands)) return null;
  const b = brands.find((x) => (x as { slug?: unknown })?.slug === slug) as
    | { name?: unknown; legalName?: unknown; chrome?: Record<string, unknown> }
    | undefined;
  const c = b?.chrome;
  const url = (k: string) => (typeof c?.[k] === "string" && HTTPS.test(c[k] as string) ? (c[k] as string) : null);
  const topMark = url("topMark"), bottomMark = url("bottomMark"), bottomHref = url("bottomHref");
  if (!b || !topMark || !bottomMark || !bottomHref) return null;
  const name = typeof b.name === "string" && b.name.trim() ? b.name.trim() : FALLBACK_CHROME.name;
  const entity = typeof b.legalName === "string" && b.legalName.trim() ? b.legalName.trim() : FALLBACK_CHROME.entity;
  return { name, entity, topMark, bottomMark, bottomHref };
}

export type Brand = { name: string; theme: PortalTheme; chrome: BrandChrome };

const FALLBACK_BRAND: Brand = { name: FALLBACK_NAME, theme: FALLBACK_THEME, chrome: FALLBACK_CHROME };

/** Brand name, portal theme and frame marks for a feed slug, from one feed read; EXFCT on any failure. */
export async function loadBrand(slug: string, fetchImpl: typeof fetch = fetch): Promise<Brand> {
  try {
    const res = await fetchImpl(BRAND_FEED_URL, { signal: AbortSignal.timeout(FEED_TIMEOUT_MS) });
    if (!res.ok) return FALLBACK_BRAND;
    const feed = await res.json();
    const name = nameFromFeed(feed, slug) ?? FALLBACK_NAME;
    return {
      name,
      theme: themeFromFeed(feed, slug) ?? FALLBACK_THEME,
      chrome: chromeFromFeed(feed, slug) ?? { ...FALLBACK_CHROME, name },
    };
  } catch {
    return FALLBACK_BRAND;
  }
}
