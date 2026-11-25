import { NextResponse } from "next/server";
import { sameOriginJson } from "@/lib/accounts/http";
import { NO_STORE, portalMember } from "@/lib/portal-auth";
import { listActionItems, setActionItemStatus, type ActionStatus } from "@/lib/portal-store";

export const runtime = "edge";

const STATUSES = new Set(["OPEN", "DONE", "DISMISSED"]);

export async function GET(request: Request): Promise<Response> {
  const auth = await portalMember();
  if ("response" in auth) return auth.response;
  const status = new URL(request.url).searchParams.get("status")?.toUpperCase() ?? "OPEN";
  const items = await listActionItems(auth.member.clientOrg.id, STATUSES.has(status) || status === "ALL" ? (status as ActionStatus) : "OPEN");
  return NextResponse.json({ ok: true, items }, { headers: NO_STORE });
}

/** `{ id, status }` — complete, dismiss or reopen an item in the caller's org. */
export async function PATCH(request: Request): Promise<Response> {
  if (!sameOriginJson(request)) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const auth = await portalMember();
  if ("response" in auth) return auth.response;
  if (auth.member.role === "VIEWER") return NextResponse.json({ error: "forbidden_role" }, { status: 403 });
  const body = (await request.json().catch(() => null)) as { id?: unknown; status?: unknown } | null;
  const id = typeof body?.id === "string" ? body.id : "";
  const status = typeof body?.status === "string" ? body.status.toUpperCase() : "";
  if (!id || !STATUSES.has(status)) return NextResponse.json({ error: "validation_failed" }, { status: 400 });
  const ok = await setActionItemStatus(auth.member.clientOrg.id, id, status as ActionStatus, auth.member.email);
  return ok ? NextResponse.json({ ok: true }) : NextResponse.json({ error: "not_found" }, { status: 404 });
}
