/**
 * Screen theme and frame marks from the Brand Center feed (brand.fynygryfgroup.com/brands.json).
 * The host picks the storefront (storefrontForHost), whose `key` is the feed slug;
 * the brand's `portal` and `chrome` blocks supply colours and marks, and EXFCT is the fallback.
 */
import { EXFCT_STOREFRONT, STOREFRONTS, liveStorefrontForHost, type Storefront } from "./storefront";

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
export type BrandChrome = { name: string; entity: string; /** "" = no mark yet: the frame shows the name. */ topMark: string; bottomMark: string; bottomHref: string };

export const FALLBACK_CHROME: BrandChrome = {
  name: FALLBACK_NAME,
  entity: "FYNYGRYF GROUP, LLC",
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

let lastFeed: unknown = null;

/** Forget the last good feed (tests). */
export function resetFeedCache(): void {
  lastFeed = null;
}

/** The feed, or the last good copy this isolate read when the feed is down or slow. */
async function readFeed(fetchImpl: typeof fetch): Promise<unknown> {
  try {
    const res = await fetchImpl(BRAND_FEED_URL, { signal: AbortSignal.timeout(FEED_TIMEOUT_MS) });
    if (res.ok) {
      const feed = await res.json();
      if (Array.isArray((feed as { brands?: unknown })?.brands)) lastFeed = feed;
    }
  } catch {
    /* use the last good copy */
  }
  return lastFeed;
}

function brandFromFeed(feed: unknown, slug: string): Brand {
  if (!feed) return FALLBACK_BRAND;
  const name = nameFromFeed(feed, slug) ?? FALLBACK_NAME;
  return {
    name,
    theme: themeFromFeed(feed, slug) ?? FALLBACK_THEME,
    // A brand without Brand Center marks shows its name as text, never the EXFCT wordmark.
    chrome: chromeFromFeed(feed, slug) ?? { ...FALLBACK_CHROME, name, topMark: slug === EXFCT_STOREFRONT.key ? FALLBACK_CHROME.topMark : "" },
  };
}

/** Brand name, portal theme and frame marks for a feed slug, from one feed read; EXFCT on any failure. */
export async function loadBrand(slug: string, fetchImpl: typeof fetch = fetch): Promise<Brand> {
  return brandFromFeed(await readFeed(fetchImpl), slug);
}

const bareHost = (host: string | null | undefined) => (host ?? "").toLowerCase().split(":")[0] ?? "";
const HOSTNAME = /^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$/;

/** Brand slug the feed's `hosts` map (Brand Center sites.ts) gives this host, only for its connect tier. */
export function slugFromFeed(feed: unknown, host: string | null | undefined): string | null {
  const hosts = (feed as { hosts?: unknown })?.hosts;
  if (!hosts || typeof hosts !== "object") return null;
  const e = (hosts as Record<string, { slug?: unknown; tier?: unknown } | undefined>)[bareHost(host)];
  return e && typeof e.slug === "string" && e.tier === "connect" ? e.slug : null;
}

/** https://<www host> for a brand from its feed `sites` block, or null. */
export function salesUrlFromFeed(feed: unknown, slug: string): string | null {
  const brands = (feed as { brands?: unknown })?.brands;
  if (!Array.isArray(brands)) return null;
  const www = (brands.find((b) => (b as { slug?: unknown })?.slug === slug) as { sites?: { www?: unknown } } | undefined)?.sites?.www;
  return typeof www === "string" && HOSTNAME.test(www) ? `https://${www}` : null;
}

/**
 * Connect brand for a request host. A live storefront host sells that storefront. A host the feed
 * lists as another brand's connect site gets that brand's frame with `storefront: null`: the funnel
 * shows it is not taking orders yet instead of selling EXFCT under another brand. Anything else is EXFCT.
 */
/**
 * Feed slug of a brand whose connect host this is but that has no live storefront: the funnel must not
 * run for it at all (middleware rewrites to /not-taking-orders before any page renders or fetches plans).
 */
export async function closedConnectSlug(host: string | null | undefined, fetchImpl: typeof fetch = fetch): Promise<string | null> {
  if (liveStorefrontForHost(host)) return null;
  const slug = slugFromFeed(await readFeed(fetchImpl), host);
  return slug && !STOREFRONTS.some((s) => s.status === "live" && s.key === slug) ? slug : null;
}

export type ConnectBrand = Brand & { slug: string; storefront: Storefront | null; salesUrl: string };

export async function loadConnectBrand(host: string | null | undefined, fetchImpl: typeof fetch = fetch): Promise<ConnectBrand> {
  const feed = await readFeed(fetchImpl);
  const live = liveStorefrontForHost(host);
  const fromFeed = live ? null : slugFromFeed(feed, host);
  if (fromFeed && !STOREFRONTS.some((s) => s.status === "live" && s.key === fromFeed)) {
    const b = brandFromFeed(feed, fromFeed);
    return { ...b, slug: fromFeed, storefront: null, salesUrl: salesUrlFromFeed(feed, fromFeed) ?? b.chrome.bottomHref };
  }
  const storefront = live ?? STOREFRONTS.find((s) => s.status === "live" && s.key === fromFeed) ?? EXFCT_STOREFRONT;
  const b = brandFromFeed(feed, storefront.key);
  return {
    ...b,
    name: storefront.brandName,
    chrome: { ...b.chrome, name: storefront.brandName },
    slug: storefront.key,
    storefront,
    salesUrl: storefront.salesUrl || b.chrome.bottomHref,
  };
}
