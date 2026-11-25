import { NextResponse } from "next/server";
import { clientExportKey, getExecutedPacket, putSealedObject, readR2AgreementsEnv } from "@/lib/agreements-r2";
import { sha256HexFromArrayBuffer } from "@/lib/edge-crypto";
import { REPORT_TYPES, generateReport, type ReportType } from "@/lib/exporter";
import { NO_STORE, portalMember } from "@/lib/portal-auth";
import { EXPORT_ROLES, insertClientExport, listClientExports } from "@/lib/portal-store";

export const runtime = "edge";

const DAY = /^\d{4}-\d{2}-\d{2}$/;

/** Lists the org's Schedule E exports; `?id=` streams one after re-checking its SHA-256. */
export async function GET(request: Request): Promise<Response> {
  const auth = await portalMember();
  if ("response" in auth) return auth.response;
  const exports = await listClientExports(auth.member.clientOrg.id);
  const id = new URL(request.url).searchParams.get("id");
  if (!id) return NextResponse.json({ ok: true, role: auth.member.role, exports }, { headers: NO_STORE });

  const exp = exports.find((e) => e.id === id && e.status === "READY");
  if (!exp?.r2Key || !exp.sha256) return NextResponse.json({ error: "not_found" }, { status: 404, headers: NO_STORE });
  const r2 = readR2AgreementsEnv();
  if (!r2) return NextResponse.json({ error: "r2_agreements_not_configured" }, { status: 503, headers: NO_STORE });
  const bytes = await getExecutedPacket(r2, exp.r2Key);
  if (!bytes) return NextResponse.json({ error: "export_missing" }, { status: 502, headers: NO_STORE });
  if ((await sha256HexFromArrayBuffer(bytes.slice().buffer)) !== exp.sha256) {
    return NextResponse.json({ error: "export_hash_mismatch" }, { status: 502, headers: NO_STORE });
  }
  return new Response(bytes.slice().buffer as ArrayBuffer, {
    headers: {
      ...NO_STORE,
      "content-type": "application/json",
      "content-disposition": `attachment; filename="rtfct-${exp.reportType}-${exp.periodFrom}-${exp.periodTo}.json"`,
      "x-content-sha256": exp.sha256,
    },
  });
}

/**
 * Generates one Schedule E report through the exporter, seals the exact bytes
 * in R2 and records the SHA-256. Every attempt is recorded, failures included.
 */
export async function POST(request: Request): Promise<Response> {
  const auth = await portalMember();
  if ("response" in auth) return auth.response;
  const { member } = auth;
  if (!EXPORT_ROLES.includes(member.role)) return NextResponse.json({ error: "forbidden_role" }, { status: 403, headers: NO_STORE });

  const body = (await request.json().catch(() => null)) as { type?: unknown; from?: unknown; to?: unknown } | null;
  const type = body?.type as ReportType;
  const from = typeof body?.from === "string" ? body.from : "";
  const to = typeof body?.to === "string" ? body.to : "";
  if (!REPORT_TYPES.includes(type)) return NextResponse.json({ error: "invalid_report_type" }, { status: 400, headers: NO_STORE });
  if (!DAY.test(from) || !DAY.test(to) || to < from) return NextResponse.json({ error: "invalid_period" }, { status: 400, headers: NO_STORE });

  const base = { clientOrgId: member.clientOrg.id, reportType: type, periodFrom: from, periodTo: to, requestedBy: member.email };
  const fail = async (status: number, error: string) => {
    const id = await insertClientExport({ ...base, error });
    return NextResponse.json({ error, id }, { status, headers: NO_STORE });
  };

  const tenant = member.clientOrg.interceptorTenantId;
  if (!tenant) return fail(409, "no_tenant");
  const r2 = readR2AgreementsEnv();
  if (!r2) return fail(503, "r2_agreements_not_configured");
  const res = await generateReport(tenant, type, from, to);
  if (!res.ok) return fail(res.status, res.error);

  const bytes = new TextEncoder().encode(res.body.text);
  const sha256 = await sha256HexFromArrayBuffer(bytes.slice().buffer);
  const r2Key = clientExportKey(member.clientOrg.id, sha256);
  try {
    await putSealedObject(r2, r2Key, bytes, sha256, "application/json");
  } catch {
    return fail(502, "r2_put_failed");
  }
  const id = await insertClientExport({
    ...base,
    ready: { r2Key, sha256, byteSize: bytes.byteLength, recordCount: res.body.report.recordCount, truncated: res.body.report.truncated },
  });
  return NextResponse.json({ ok: true, id, sha256, recordCount: res.body.report.recordCount, truncated: res.body.report.truncated }, { headers: NO_STORE });
}
