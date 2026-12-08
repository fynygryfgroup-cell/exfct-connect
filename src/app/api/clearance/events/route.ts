import { NextResponse } from "next/server";
import { bearerOk } from "@/lib/auth";
import { handleClearanceEvent, parseClearanceEvent } from "@/lib/clearance-events";

export const runtime = "edge";

/** Clearance usage alerts and reconciled Registry blocks. Clearance sends Connect's BEARER_TOKEN. */
export async function POST(request: Request): Promise<Response> {
  if (!bearerOk(request)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const event = parseClearanceEvent(await request.json().catch(() => null));
  if (!event) return NextResponse.json({ error: "invalid_event" }, { status: 400 });
  return NextResponse.json({ outcome: await handleClearanceEvent(event) });
}
