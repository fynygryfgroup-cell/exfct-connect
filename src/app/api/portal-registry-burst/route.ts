import { NextResponse } from "next/server";
import { verifyPortalRequest } from "@/lib/portal-billing";
import { burstState, endBurst, startBurst } from "@/lib/registry-burst";
import { getRegistryOrder } from "@/lib/registry-orders";

export const runtime = "edge";

const NO_STORE = { "cache-control": "no-store" };

/**
 * Signed portal calls for the Enterprise burst of one Registry order (dealId = order id).
 *   GET  ?dealId=…                    -> { eligible, bursting, endsAt }
 *   POST ?dealId=…&action=start|end   -> same shape after the change
 * x-portal-signature: t=…,v1=HMAC(PORTAL_EVENTS_SECRET, `${t}.${METHOD} ${pathname}${search}`)
 */
async function handle(request: Request, method: "GET" | "POST"): Promise<Response> {
  const secret = process.env.PORTAL_EVENTS_SECRET?.trim();
  if (!secret) return NextResponse.json({ error: "not_configured" }, { status: 503, headers: NO_STORE });
  const url = new URL(request.url);
  if (!(await verifyPortalRequest(secret, request.headers.get("x-portal-signature"), `${method} ${url.pathname}${url.search}`))) {
    return NextResponse.json({ error: "bad_signature" }, { status: 401, headers: NO_STORE });
  }
  const order = await getRegistryOrder(url.searchParams.get("dealId")?.trim() ?? "");
  if (!order) return NextResponse.json({ error: "not_found" }, { status: 404, headers: NO_STORE });
  if (method === "GET") return NextResponse.json(await burstState(order), { headers: NO_STORE });
  const action = url.searchParams.get("action");
  if (action !== "start" && action !== "end") return NextResponse.json({ error: "bad_action" }, { status: 400, headers: NO_STORE });
  const res = action === "start" ? await startBurst(order) : await endBurst(order);
  return res.ok ? NextResponse.json(res.state, { headers: NO_STORE }) : NextResponse.json({ error: res.error }, { status: res.status, headers: NO_STORE });
}

export const GET = (request: Request): Promise<Response> => handle(request, "GET");
export const POST = (request: Request): Promise<Response> => handle(request, "POST");
