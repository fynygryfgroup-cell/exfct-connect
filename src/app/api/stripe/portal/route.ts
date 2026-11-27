import { NextResponse } from "next/server";
import { bearerOk } from "@/lib/auth";
import { portalSession } from "@/lib/stripe-billing";

export const runtime = "edge";

/** Operator/server-only (Bearer): Customer Portal session for { customerId, returnUrl? }. */
export async function POST(request: Request): Promise<Response> {
  if (!bearerOk(request)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  let body: { customerId?: unknown; returnUrl?: unknown };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }
  const customerId = String(body.customerId ?? "");
  if (!/^cus_[A-Za-z0-9]+$/.test(customerId)) return NextResponse.json({ error: "invalid_customer" }, { status: 400 });
  const base = process.env.CONNECT_BASE_URL?.trim().replace(/\/+$/, "") || new URL(request.url).origin;
  const returnUrl = typeof body.returnUrl === "string" && body.returnUrl.startsWith(base) ? body.returnUrl : base;
  try {
    const res = await portalSession(customerId, returnUrl);
    return res.ok ? NextResponse.json({ url: res.url }) : NextResponse.json({ error: res.error }, { status: res.status });
  } catch (err) {
    return NextResponse.json({ error: "stripe_error", message: err instanceof Error ? err.message : "unknown" }, { status: 502 });
  }
}
