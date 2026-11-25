import { NextResponse } from "next/server";
import { latestRecords } from "@/lib/exporter";
import { NO_STORE, portalMember } from "@/lib/portal-auth";

export const runtime = "edge";

/**
 * Reports whether the org's tenant has sealed its first record. Reads the
 * exporter's result-only projection with the server-held service key, so the
 * client never pastes a tenant key into the portal.
 */
export async function GET(): Promise<Response> {
  const auth = await portalMember();
  if ("response" in auth) return auth.response;
  const tenant = auth.member.clientOrg.interceptorTenantId;
  if (!tenant) return NextResponse.json({ error: "no_tenant" }, { status: 404, headers: NO_STORE });
  const res = await latestRecords(tenant, 1);
  if (!res.ok) return NextResponse.json({ error: res.error }, { status: res.status, headers: NO_STORE });
  const record = res.body.records[0] ?? null;
  return NextResponse.json({ ok: true, sealed: record !== null, record }, { headers: NO_STORE });
}
