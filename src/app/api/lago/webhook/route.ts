import { NextResponse } from "next/server";
import { verifyLagoWebhook } from "@/lib/lago";
import { capturePayment } from "@/lib/onboarding-advance";

export const runtime = "edge";

/**
 * Lago payment webhook: the first invoice reaching payment_status "succeeded"
 * is the default payment-capture event. Customers are created with
 * external_id = deal id, so the deal is found without a lookup table.
 */
export async function POST(request: Request): Promise<Response> {
  const hmacKey = process.env.LAGO_WEBHOOK_HMAC_KEY?.trim();
  if (!hmacKey) return NextResponse.json({ error: "lago_webhook_not_configured" }, { status: 503 });
  const raw = await request.text();
  if (!(await verifyLagoWebhook(raw, request.headers.get("x-lago-signature"), hmacKey))) {
    return NextResponse.json({ error: "invalid_signature" }, { status: 401 });
  }
  let event: { webhook_type?: string; invoice?: { lago_id?: string; payment_status?: string; customer?: { external_id?: string } } };
  try {
    event = JSON.parse(raw) as typeof event;
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }
  if (event.webhook_type !== "invoice.payment_status_updated" || event.invoice?.payment_status !== "succeeded") {
    return NextResponse.json({ ok: true, ignored: true });
  }
  const dealId = event.invoice.customer?.external_id ?? "";
  if (!dealId) return NextResponse.json({ ok: true, ignored: true });
  const captured = await capturePayment(dealId, "lago", event.invoice.lago_id ?? "lago-invoice");
  return NextResponse.json({ ok: true, captured });
}
