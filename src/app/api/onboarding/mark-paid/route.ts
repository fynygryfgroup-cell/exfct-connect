import { NextResponse } from "next/server";
import { bearerOk } from "@/lib/auth";
import { capturePayment } from "@/lib/onboarding-advance";
import { getDeal } from "@/lib/onboarding-store";

export const runtime = "edge";

/** Operator records a wire/ACH payment received against the first invoice. */
export async function POST(request: Request): Promise<Response> {
  if (!bearerOk(request)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  let body: { dealId?: unknown; reference?: unknown };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }
  const dealId = typeof body.dealId === "string" ? body.dealId.trim() : "";
  const reference = typeof body.reference === "string" ? body.reference.trim() : "";
  if (!dealId || !reference) return NextResponse.json({ error: "validation_failed" }, { status: 400 });
  const deal = await getDeal(dealId);
  if (!deal) return NextResponse.json({ error: "not_found" }, { status: 404 });
  const captured = await capturePayment(dealId, "manual", reference);
  const current = (await getDeal(dealId)) ?? deal;
  if (!captured && current.state === "libresign_executed") return NextResponse.json({ error: "not_payable" }, { status: 409 });
  if (!captured && ["plan_configured", "schedules_assembled", "failed"].includes(current.state)) {
    return NextResponse.json({ error: "not_signed", state: current.state }, { status: 409 });
  }
  return NextResponse.json({ ok: true, captured, state: current.state, error: current.error });
}
