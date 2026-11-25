import { NextResponse, type NextRequest } from "next/server";

/**
 * Host-based routing: one deployment serves every operating entity's portal.
 * On a portal host, `/x` is served from `/portal/x`; account and API routes
 * pass through untouched. Hosts come from PORTAL_HOSTS (comma-separated).
 */
const DEFAULT_PORTAL_HOSTS = "portal.fynygryf.com";
const PASS_THROUGH = /^\/(portal|api|account|access|_next|fonts|brand|favicon)/;

export function middleware(request: NextRequest): NextResponse {
  const hosts = (process.env.PORTAL_HOSTS ?? DEFAULT_PORTAL_HOSTS).split(",").map((h) => h.trim().toLowerCase());
  const host = (request.headers.get("host") ?? "").toLowerCase();
  const { pathname } = request.nextUrl;
  if (!hosts.includes(host) || PASS_THROUGH.test(pathname)) return NextResponse.next();
  const url = request.nextUrl.clone();
  url.pathname = `/portal${pathname === "/" ? "" : pathname}`;
  return NextResponse.rewrite(url);
}

export const config = { matcher: ["/((?!_next/static|_next/image).*)"] };
