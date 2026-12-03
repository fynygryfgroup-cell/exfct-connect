import { NextResponse } from "next/server";
import { verifyMercurySignature } from "@/lib/mercury";
import { runRegistryBilling } from "@/lib/registry-billing";

export const runtime = "edge";

/**
 * Mercury transaction events. Mercury sends no invoice-paid event, so any signed event
 * triggers a billing run, which reads each open invoice back from Mercury.
 */
export async function POST(request: Request): Promise<Response> {
  const secret = process.env.MERCURY_WEBHOOK_SECRET?.trim();
  if (!secret) return NextResponse.json({ error: "not_configured" }, { status: 503 });
  const raw = await request.text();
  if (!(await verifyMercurySignature(secret, request.headers.get("mercury-signature") ?? "", raw))) {
    return NextResponse.json({ error: "invalid_signature" }, { status: 400 });
  }
  const report = await runRegistryBilling();
  if (report.errors.length) console.error("registry_billing_errors", report.errors.join(" | "));
  return NextResponse.json({ received: true, paid: report.paid });
}
