import { NextResponse } from "next/server";

export const NO_STORE = { "cache-control": "no-store" };

export function reply(body: Record<string, unknown>, status = 200): Response {
  return NextResponse.json(body, { status, headers: NO_STORE });
}

export async function readBody(request: Request): Promise<Record<string, unknown> | null> {
  try {
    const body = (await request.json()) as unknown;
    return body && typeof body === "object" ? (body as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

export function field(body: Record<string, unknown>, key: string, max = 200): string {
  const v = body[key];
  return typeof v === "string" ? v.trim().slice(0, max) : "";
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function normalEmail(value: string): string | null {
  const email = value.trim().toLowerCase();
  return EMAIL.test(email) && email.length <= 254 ? email : null;
}

/** Only same-site relative paths survive, so a crafted ?next= cannot bounce a fresh session off-site. */
export function safeNext(value: unknown): string {
  return typeof value === "string" && /^\/(?!\/)[\w\-./?=&%#]*$/.test(value) ? value : "/checkout/select";
}

/** One cookie for connect.rtfct.net and portal.rtfct.net; previews on other hosts keep it host-only. */
export function cookieDomain(host: string | null): string | undefined {
  const h = ((host ?? "").split(":")[0] ?? "").toLowerCase();
  return h === "rtfct.net" || h.endsWith(".rtfct.net") ? ".rtfct.net" : undefined;
}

/**
 * Account POSTs only accept JSON from our own origins: a cross-site form cannot send
 * application/json without a CORS preflight, and the Origin check covers the rest.
 */
export function sameOriginJson(request: Request): boolean {
  if (!(request.headers.get("content-type") ?? "").includes("application/json")) return false;
  const origin = request.headers.get("origin");
  if (!origin) return false;
  try {
    const o = new URL(origin).host;
    const host = request.headers.get("host") ?? "";
    return o === host || (cookieDomain(o) !== undefined && cookieDomain(host) !== undefined);
  } catch {
    return false;
  }
}
