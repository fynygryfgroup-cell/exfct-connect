import { NextResponse } from "next/server";
import { sameOriginJson } from "@/lib/accounts/http";
import { NO_STORE, portalMember } from "@/lib/portal-auth";
import { HOLD_ROLES, listEngagements, setLitigationHold } from "@/lib/portal-store";

export const runtime = "edge";

export async function GET(): Promise<Response> {
  const auth = await portalMember();
  if ("response" in auth) return auth.response;
  const engagements = await listEngagements(auth.member.clientOrg.id);
  return NextResponse.json({ ok: true, role: auth.member.role, engagements }, { headers: NO_STORE });
}

/** `{ engagementId, hold, reason }` — litigation hold; OWNER and DECISION_MAKER only. */
export async function PATCH(request: Request): Promise<Response> {
  if (!sameOriginJson(request)) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const auth = await portalMember();
  if ("response" in auth) return auth.response;
  if (!HOLD_ROLES.includes(auth.member.role)) return NextResponse.json({ error: "forbidden_role" }, { status: 403 });
  const body = (await request.json().catch(() => null)) as { engagementId?: unknown; hold?: unknown; reason?: unknown } | null;
  const engagementId = typeof body?.engagementId === "string" ? body.engagementId : "";
  const reason = typeof body?.reason === "string" ? body.reason.trim() : "";
  if (!engagementId || typeof body?.hold !== "boolean" || !reason) {
    return NextResponse.json({ error: "validation_failed" }, { status: 400 });
  }
  const engagement = await setLitigationHold(auth.member.clientOrg.id, engagementId, body.hold, auth.member.email, reason);
  if (!engagement) return NextResponse.json({ error: "not_found" }, { status: 404 });
  return NextResponse.json({ ok: true, engagement });
}
