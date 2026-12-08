import { NextResponse, type NextRequest } from "next/server";
import { closedConnectSlug } from "@/lib/brand-theme";
import { storefrontForHost } from "@/lib/storefront";

/**
 * Host-based routing: one deployment serves every operating entity's portal.
 * On a portal host, `/x` is served from `/portal/x`; account and API routes
 * pass through untouched. Hosts come from PORTAL_HOSTS (comma-separated).
 */
const DEFAULT_PORTAL_HOSTS = "portal.rtfct.net";
const PASS_THROUGH = /^\/(portal|api|account|access|_next|fonts|brand|favicon)/;

/** The portal moved to eco-portal; old portal hosts keep their paths and redirect there. */
const MOVED_PORTAL_HOSTS: Record<string, string> = { "portal.rtfct.net": "portal.exfct.com" };

/** Marketing pages Connect used to carry; they belong on the brand's sales site. */
const RETIRED_PAGES = /^\/(1095-day-anchor|2026-avalanche|active-kernel|agentic-evaluation|agile-onboarding|community-substrate|contact|corporate|corporate-provenance|cryptographic-sovereignty|developer-quickstart|dual-tier-scaling|ecosystem|enc-telemetry|engines|evaluation-gateway|evidentiary-export|financial-services|forge|frictionless-deployment|healthcare|human-resources|insurance|jurisdictional-deep-dives|legal-industry|managed-infrastructure|mandates|modular-contracting|paradigm|patchwork|philosophy|rtfct-udbp|safe-harbor|security-redundancy|smb|solutions|sovereign-runtime|sovereign-vault|structural-ethics|total-perimeter-defense|trust-manifest|vanguard-cohort-design-partnerships|vgl-ledger|white-labeling)(\/|$)/;

/** Funnel routes; on a brand's connect host without a live storefront they are rewritten to /not-taking-orders. */
const FUNNEL = /^\/(order|legal|checkout|access)(\/|$)/;

export async function middleware(request: NextRequest): Promise<NextResponse> {
  const movedTo = MOVED_PORTAL_HOSTS[(request.headers.get("host") ?? "").toLowerCase()];
  if (movedTo) {
    const target = request.nextUrl.clone();
    target.protocol = "https:";
    target.host = movedTo;
    target.port = "";
    return NextResponse.redirect(target, 301);
  }
  if (RETIRED_PAGES.test(request.nextUrl.pathname)) {
    const storefront = storefrontForHost(request.headers.get("host"));
    return NextResponse.redirect(storefront.salesUrl || "https://exfct.com", 301);
  }
  if (FUNNEL.test(request.nextUrl.pathname) && (await closedConnectSlug(request.headers.get("host")))) {
    const closed = request.nextUrl.clone();
    closed.pathname = "/not-taking-orders";
    closed.search = "";
    return NextResponse.rewrite(closed);
  }
  const hosts = (process.env.PORTAL_HOSTS ?? DEFAULT_PORTAL_HOSTS).split(",").map((h) => h.trim().toLowerCase());
  const host = (request.headers.get("host") ?? "").toLowerCase();
  const { pathname } = request.nextUrl;
  if (!hosts.includes(host) || PASS_THROUGH.test(pathname)) return NextResponse.next();
  const url = request.nextUrl.clone();
  url.pathname = `/portal${pathname === "/" ? "" : pathname}`;
  return NextResponse.rewrite(url);
}

export const config = { matcher: ["/((?!_next/static|_next/image).*)"] };
