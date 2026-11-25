import { NextResponse } from "next/server";
import { getExecutedPacket, readR2AgreementsEnv } from "@/lib/agreements-r2";
import { sha256HexFromArrayBuffer } from "@/lib/edge-crypto";
import { NO_STORE, portalMember } from "@/lib/portal-auth";
import { listExecutedAgreements } from "@/lib/portal-store";

export const runtime = "edge";

/**
 * Lists the org's executed agreements; `?id=` streams one sealed packet from R2
 * after re-checking it against the stored SHA-256. Rows are written only by the
 * onboarding seal step, never by clients.
 */
export async function GET(request: Request): Promise<Response> {
  const auth = await portalMember();
  if ("response" in auth) return auth.response;
  const agreements = await listExecutedAgreements(auth.member.clientOrg.id);
  const id = new URL(request.url).searchParams.get("id");
  if (!id) return NextResponse.json({ ok: true, agreements }, { headers: NO_STORE });

  const agreement = agreements.find((a) => a.id === id);
  if (!agreement) return NextResponse.json({ error: "not_found" }, { status: 404, headers: NO_STORE });
  const r2 = readR2AgreementsEnv();
  if (!r2) return NextResponse.json({ error: "r2_agreements_not_configured" }, { status: 503, headers: NO_STORE });
  const bytes = await getExecutedPacket(r2, agreement.r2Key);
  if (!bytes) return NextResponse.json({ error: "packet_missing" }, { status: 502, headers: NO_STORE });
  if ((await sha256HexFromArrayBuffer(bytes.slice().buffer)) !== agreement.sha256) {
    return NextResponse.json({ error: "packet_hash_mismatch" }, { status: 502, headers: NO_STORE });
  }
  return new Response(bytes.slice().buffer as ArrayBuffer, {
    headers: {
      ...NO_STORE,
      "content-type": "application/pdf",
      "content-disposition": `attachment; filename="rtfct-agreement-${agreement.dealId}.pdf"`,
      "x-content-sha256": agreement.sha256,
    },
  });
}
