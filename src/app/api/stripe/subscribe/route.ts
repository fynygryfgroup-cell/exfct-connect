import { NextResponse } from "next/server";
import { sameOriginJson } from "@/lib/accounts/http";
import { bearerOk } from "@/lib/auth";
import { subscriptionCheckout } from "@/lib/stripe-billing";
import { getStripeEntity } from "@/lib/stripe-entities";
import { stripeConfigured } from "@/lib/stripe";

export const runtime = "edge";

/**
 * Self-serve Stripe Billing subscription via hosted Checkout.
 * Body: { entity, lookupKey (plan code from rtfct.net, e.g. record-l1-yearly), email, reference? }.
 */
export async function POST(request: Request): Promise<Response> {
  if (!sameOriginJson(request) && !bearerOk(request)) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  if (!stripeConfigured()) return NextResponse.json({ error: "stripe_not_configured" }, { status: 503 });
  let body: { entity?: unknown; lookupKey?: unknown; email?: unknown; reference?: unknown };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }
  const entity = getStripeEntity(String(body.entity ?? ""));
  const lookupKey = String(body.lookupKey ?? "").trim();
  const email = String(body.email ?? "").trim();
  if (!entity) return NextResponse.json({ error: "unknown_entity" }, { status: 400 });
  if (!/^[a-z0-9-]{2,80}$/.test(lookupKey)) return NextResponse.json({ error: "invalid_lookup_key" }, { status: 400 });
  if (!/^[^\s@]+@[^\s@]+$/.test(email)) return NextResponse.json({ error: "invalid_email" }, { status: 400 });
  const origin = process.env.CONNECT_BASE_URL?.trim().replace(/\/+$/, "") || new URL(request.url).origin;
  try {
    const res = await subscriptionCheckout({ entity, lookupKey, email, origin, clientReferenceId: body.reference ? String(body.reference).slice(0, 200) : undefined });
    return res.ok ? NextResponse.json({ url: res.url }) : NextResponse.json({ error: res.error }, { status: res.status });
  } catch (err) {
    return NextResponse.json({ error: "stripe_error", message: err instanceof Error ? err.message : "unknown" }, { status: 502 });
  }
}
