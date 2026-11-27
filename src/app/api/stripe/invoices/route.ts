import { NextResponse } from "next/server";
import { bearerOk } from "@/lib/auth";
import { retainerInvoice, type RetainerLine } from "@/lib/stripe-billing";
import { getStripeEntity } from "@/lib/stripe-entities";

export const runtime = "edge";

/**
 * Operator-only (Bearer): issue a consulting retainer invoice.
 * Body: { entity, email, name, reference, daysUntilDue?, lines: [{ description, amountCents }] }.
 * `reference` makes the call idempotent (same reference -> same invoice).
 */
export async function POST(request: Request): Promise<Response> {
  if (!bearerOk(request)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  let body: { entity?: unknown; email?: unknown; name?: unknown; reference?: unknown; daysUntilDue?: unknown; lines?: unknown };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }
  const entity = getStripeEntity(String(body.entity ?? ""));
  if (!entity) return NextResponse.json({ error: "unknown_entity" }, { status: 400 });
  if (!entity.lines.includes("consulting")) return NextResponse.json({ error: "entity_not_consulting" }, { status: 400 });
  const email = String(body.email ?? "").trim();
  const reference = String(body.reference ?? "").trim();
  if (!/^[^\s@]+@[^\s@]+$/.test(email)) return NextResponse.json({ error: "invalid_email" }, { status: 400 });
  if (!/^[A-Za-z0-9-]{3,80}$/.test(reference)) return NextResponse.json({ error: "invalid_reference" }, { status: 400 });
  const lines: RetainerLine[] = Array.isArray(body.lines)
    ? body.lines.map((l: { description?: unknown; amountCents?: unknown }) => ({ description: String(l?.description ?? "").slice(0, 250), amountCents: Math.round(Number(l?.amountCents)) }))
    : [];
  const days = Number(body.daysUntilDue ?? 30);
  try {
    const res = await retainerInvoice({ entity, email, name: String(body.name ?? "").slice(0, 200), lines, reference, daysUntilDue: Number.isInteger(days) && days > 0 && days <= 90 ? days : 30 });
    return res.ok ? NextResponse.json(res) : NextResponse.json({ error: res.error }, { status: res.status });
  } catch (err) {
    return NextResponse.json({ error: "stripe_error", message: err instanceof Error ? err.message : "unknown" }, { status: 502 });
  }
}
