import { NextResponse } from "next/server";
import { verifyLagoWebhook } from "@/lib/lago";
import { capturePayment } from "@/lib/onboarding-advance";
import { applyUsageAlert } from "@/lib/portal-infra";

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
  let event: {
    webhook_type?: string;
    triggered_alert?: { external_customer_id?: string; billable_metric_code?: string; crossed_thresholds?: { code?: string }[] };
    invoice?: { lago_id?: string; payment_status?: string; customer?: { external_id?: string } } };
  try {
    event = JSON.parse(raw) as typeof event;
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }
  // Usage alerts (80% warning / 150% suspension clock); customers' external_id is the deal id.
  if (event.webhook_type === "alert.triggered") {
    const alert = event.triggered_alert;
    const dealId = alert?.external_customer_id ?? "";
    if (!dealId) return NextResponse.json({ ok: true, ignored: true });
    const thresholds = (alert?.crossed_thresholds ?? []).map((t) => t.code ?? "");
    const applied = await applyUsageAlert(dealId, alert?.billable_metric_code ?? "usage", thresholds);
    return NextResponse.json({ ok: true, applied });
  }
  if (event.webhook_type !== "invoice.payment_status_updated" || event.invoice?.payment_status !== "succeeded") {
    return NextResponse.json({ ok: true, ignored: true });
  }
  const dealId = event.invoice.customer?.external_id ?? "";
  if (!dealId) return NextResponse.json({ ok: true, ignored: true });
  const captured = await capturePayment(dealId, "lago", event.invoice.lago_id ?? "lago-invoice");
  return NextResponse.json({ ok: true, captured });
}
