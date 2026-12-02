import { NextResponse } from "next/server";
import { getExecutedPacket, readR2AgreementsEnv } from "@/lib/agreements-r2";
import { portalRequestMessage, verifyPortalRequest } from "@/lib/portal-billing";
import { executedAgreementForDeal } from "@/lib/portal-store";

export const runtime = "edge";

const NO_STORE = { "cache-control": "no-store" };

/** Signed portal read of a deal's sealed executed-agreement PDF; the portal re-checks `x-content-sha256`. */
export async function GET(request: Request): Promise<Response> {
  const secret = process.env.PORTAL_EVENTS_SECRET?.trim();
  if (!secret) return NextResponse.json({ error: "not_configured" }, { status: 503, headers: NO_STORE });
  const url = new URL(request.url);
  if (!(await verifyPortalRequest(secret, request.headers.get("x-portal-signature"), portalRequestMessage(url)))) {
    return NextResponse.json({ error: "bad_signature" }, { status: 401, headers: NO_STORE });
  }
  const dealId = url.searchParams.get("dealId")?.trim() ?? "";
  if (!dealId) return NextResponse.json({ error: "missing_deal_id" }, { status: 400, headers: NO_STORE });
  const agreement = await executedAgreementForDeal(dealId);
  if (!agreement) return NextResponse.json({ error: "not_found" }, { status: 404, headers: NO_STORE });
  const r2 = readR2AgreementsEnv();
  if (!r2) return NextResponse.json({ error: "r2_agreements_not_configured" }, { status: 503, headers: NO_STORE });
  const bytes = await getExecutedPacket(r2, agreement.r2Key);
  if (!bytes) return NextResponse.json({ error: "packet_missing" }, { status: 502, headers: NO_STORE });
  return new Response(bytes.slice().buffer as ArrayBuffer, {
    headers: { ...NO_STORE, "content-type": "application/pdf", "x-content-sha256": agreement.sha256 },
  });
}
