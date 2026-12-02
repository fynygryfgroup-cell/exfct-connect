import { NextResponse } from "next/server";
import { getDeal } from "@/lib/onboarding-store";
import { portalRequestMessage, verifyPortalRequest } from "@/lib/portal-billing";
import { dealInvoiceUrl } from "@/lib/stripe-deal-billing";

export const runtime = "edge";

const NO_STORE = { "cache-control": "no-store" };
const PAID_STATES = new Set(["payment_captured", "provisioning_pending", "provisioned"]);

/** Signed portal read of one deal's billing state; `pay=1` also returns the open invoice's hosted page. */
export async function GET(request: Request): Promise<Response> {
  const secret = process.env.PORTAL_EVENTS_SECRET?.trim();
  if (!secret) return NextResponse.json({ error: "not_configured" }, { status: 503, headers: NO_STORE });
  const url = new URL(request.url);
  if (!(await verifyPortalRequest(secret, request.headers.get("x-portal-signature"), portalRequestMessage(url)))) {
    return NextResponse.json({ error: "bad_signature" }, { status: 401, headers: NO_STORE });
  }
  const dealId = url.searchParams.get("dealId")?.trim() ?? "";
  if (!dealId) return NextResponse.json({ error: "missing_deal_id" }, { status: 400, headers: NO_STORE });
  const deal = await getDeal(dealId);
  if (!deal) return NextResponse.json({ error: "not_found" }, { status: 404, headers: NO_STORE });

  const paid = deal.paymentCapturedAt !== null || PAID_STATES.has(deal.state);
  let invoiceUrl: string | null = null;
  let invoiceError: string | null = null;
  if (url.searchParams.get("pay") === "1" && !paid) {
    if (!deal.stripeSubscriptionId) invoiceError = "no_invoice";
    else {
      try {
        const res = await dealInvoiceUrl(deal.stripeSubscriptionId);
        if (res.ok) invoiceUrl = res.url;
        else invoiceError = res.error;
      } catch {
        invoiceError = "stripe_error";
      }
    }
  }
  return NextResponse.json(
    {
      ok: true,
      dealId: deal.id,
      state: deal.state,
      planName: deal.planName,
      amountCents: deal.amountCents,
      interval: deal.interval,
      invoiced: Boolean(deal.stripeSubscriptionId || deal.lagoSubscriptionId),
      paid,
      paymentCapturedAt: deal.paymentCapturedAt,
      invoiceUrl,
      invoiceError,
    },
    { headers: NO_STORE },
  );
}
