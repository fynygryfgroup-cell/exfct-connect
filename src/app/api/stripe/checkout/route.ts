import { NextResponse } from "next/server";
import { sameOriginJson } from "@/lib/accounts/http";
import { getDeal } from "@/lib/onboarding-store";
import { stripeConfigured } from "@/lib/stripe";
import { dealInvoiceUrl } from "@/lib/stripe-deal-billing";

export const runtime = "edge";

/**
 * Sends the payer to the Stripe-hosted page for the deal subscription's first
 * invoice (card, ACH debit or bank transfer). Paying the invoice itself, rather
 * than a separate one-off charge, keeps one bill per period; invoice.paid then
 * turns into payment_captured.
 */
export async function POST(request: Request): Promise<Response> {
  if (!sameOriginJson(request)) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  if (!stripeConfigured()) return NextResponse.json({ error: "stripe_not_configured" }, { status: 503 });

  let dealId = "";
  try {
    dealId = String(((await request.json()) as { dealId?: unknown }).dealId ?? "").trim();
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }
  const deal = dealId ? await getDeal(dealId) : null;
  if (!deal) return NextResponse.json({ error: "not_found" }, { status: 404 });
  if (deal.state !== "libresign_executed") return NextResponse.json({ error: "not_payable", state: deal.state }, { status: 409 });
  if (!deal.stripeSubscriptionId) return NextResponse.json({ error: "invoice_not_ready" }, { status: 409 });

  try {
    const invoice = await dealInvoiceUrl(deal.stripeSubscriptionId);
    if (!invoice.ok) return NextResponse.json({ error: invoice.error }, { status: 409 });
    return NextResponse.json({ ok: true, url: invoice.url });
  } catch (err) {
    const message = err instanceof Error ? err.message : "stripe_invoice_failed";
    return NextResponse.json({ error: "stripe_invoice_failed", detail: message.slice(0, 200) }, { status: 502 });
  }
}
