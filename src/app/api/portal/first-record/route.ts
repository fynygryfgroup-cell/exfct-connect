import { NextResponse } from "next/server";
import { interceptorBaseUrl } from "@/lib/interceptor-tenant";
import { NO_STORE, portalMember } from "@/lib/portal-auth";

export const runtime = "edge";

/**
 * Proxies the tenant's `/v1/rtfct/records?limit=1` with the tenant key the
 * client supplies in `x-tenant-key`. Connect never stores that key (it is
 * issued once via the access link), so it is forwarded and discarded.
 */
export async function GET(request: Request): Promise<Response> {
  const auth = await portalMember();
  if ("response" in auth) return auth.response;
  if (!auth.member.clientOrg.interceptorTenantId) return NextResponse.json({ error: "no_tenant" }, { status: 404, headers: NO_STORE });
  const base = interceptorBaseUrl();
  if (!base) return NextResponse.json({ error: "interceptor_not_configured" }, { status: 503, headers: NO_STORE });
  const key = request.headers.get("x-tenant-key")?.trim() ?? "";
  if (!key) return NextResponse.json({ error: "tenant_key_required" }, { status: 400, headers: NO_STORE });
  try {
    const res = await fetch(`${base}/v1/rtfct/records?limit=1`, { headers: { authorization: `Bearer ${key}` } });
    if (!res.ok) return NextResponse.json({ error: `interceptor:${res.status}` }, { status: 502, headers: NO_STORE });
    const body = (await res.json()) as { records?: unknown[] } | unknown[];
    const records = Array.isArray(body) ? body : (body.records ?? []);
    return NextResponse.json({ ok: true, sealed: records.length > 0, record: records[0] ?? null }, { headers: NO_STORE });
  } catch {
    return NextResponse.json({ error: "interceptor_unreachable" }, { status: 502, headers: NO_STORE });
  }
}
