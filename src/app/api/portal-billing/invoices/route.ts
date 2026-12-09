import { NextResponse } from "next/server";
import { getDeal } from "@/lib/onboarding-store";
import { verifyPortalRequest } from "@/lib/portal-billing";
import { portalSession } from "@/lib/stripe-billing";
import { dealInvoices, dealPaymentSession, dealSetupSession, invoicePaymentSession, setDealPaymentMethod, stopDealAutopay } from "@/lib/stripe-deal-billing";

export const runtime = "edge";

const NO_STORE = { "cache-control": "no-store" };
const PAID_STATES = new Set(["payment_captured", "provisioning_pending", "provisioned"]);
const json = (body: Record<string, unknown>, status = 200) => NextResponse.json(body, { status, headers: NO_STORE });

/**
 * Signed portal calls for one deal's Stripe billing (portal BILLING page), under /api/portal-billing/invoices.
 *   GET  ?dealId=…                                   -> plan, invoices, default payment method
 *   POST ?dealId=…&action=pay[&invoiceId=in_…]       -> Payment Element client secret (first invoice when no invoiceId)
 *   POST ?dealId=…&action=setup                      -> SetupIntent client secret for a new card / bank account
 *   POST ?dealId=…&action=default&setupIntent=seti_… -> that saved method becomes the default; autopay on
 *   POST ?dealId=…&action=autopay-off               -> back to emailed invoices
 *   POST ?dealId=…&action=manage                    -> Stripe Customer Portal session; returns to the portal's COMMERCIAL view
 * x-portal-signature: t=…,v1=HMAC(PORTAL_EVENTS_SECRET, `${t}.${METHOD} ${pathname}${search}`)
 */
async function handle(request: Request, method: "GET" | "POST"): Promise<Response> {
  const secret = process.env.PORTAL_EVENTS_SECRET?.trim();
  if (!secret) return json({ error: "not_configured" }, 503);
  const url = new URL(request.url);
  if (!(await verifyPortalRequest(secret, request.headers.get("x-portal-signature"), `${method} ${url.pathname}${url.search}`))) {
    return json({ error: "bad_signature" }, 401);
  }
  const deal = await getDeal(url.searchParams.get("dealId")?.trim() ?? "");
  if (!deal) return json({ error: "not_found" }, 404);
  const customerId = deal.stripeCustomerId;
  const subscriptionId = deal.stripeSubscriptionId;
  const paid = deal.paymentCapturedAt !== null || PAID_STATES.has(deal.state);
  const publishableKey = process.env.STRIPE_PUBLISHABLE_KEY?.trim() || null;

  try {
    if (method === "GET") {
      const summary = { dealId: deal.id, planName: deal.planName, amountCents: deal.amountCents, interval: deal.interval, paid, publishableKey };
      if (!customerId || !subscriptionId) return json({ ok: true, ...summary, billable: false, invoices: [], paymentMethod: null, autopay: false });
      const res = await dealInvoices(customerId, subscriptionId);
      return res.ok ? json({ ok: true, ...summary, billable: true, invoices: res.invoices, paymentMethod: res.paymentMethod, autopay: res.autopay }) : json({ error: res.error }, 502);
    }
    if (!customerId || !subscriptionId) return json({ error: "no_invoice" }, 409);
    const action = url.searchParams.get("action");
    if (action === "pay") {
      const invoiceId = url.searchParams.get("invoiceId")?.trim();
      if (!invoiceId && paid) return json({ error: "already_paid" }, 409);
      const res = invoiceId ? await invoicePaymentSession(customerId, invoiceId) : await dealPaymentSession(subscriptionId);
      if (!res.ok) return json({ error: res.error }, res.error === "not_found" ? 404 : 409);
      return json({ ok: true, publishableKey, clientSecret: publishableKey ? res.clientSecret : null, url: res.url, amountDue: res.amountDue });
    }
    if (action === "setup") {
      if (!publishableKey) return json({ error: "embedded_not_configured" }, 503);
      const res = await dealSetupSession(customerId, deal.id);
      return res.ok ? json({ ok: true, publishableKey, clientSecret: res.clientSecret }) : json({ error: res.error }, 502);
    }
    if (action === "default") {
      const res = await setDealPaymentMethod(customerId, subscriptionId, url.searchParams.get("setupIntent")?.trim() ?? "");
      return res.ok ? json({ ok: true, paymentMethod: res.paymentMethod }) : json({ error: res.error }, res.error === "not_found" ? 404 : 409);
    }
    if (action === "autopay-off") {
      const res = await stopDealAutopay(subscriptionId);
      return res.ok ? json({ ok: true }) : json({ error: res.error }, 502);
    }
    if (action === "manage") {
      const returnUrl = portalReturnUrl();
      if (!returnUrl) return json({ error: "not_configured" }, 503);
      const res = await portalSession(customerId, returnUrl);
      return res.ok ? json({ ok: true, url: res.url }) : json({ error: res.error }, res.status);
    }
    return json({ error: "bad_action" }, 400);
  } catch (err) {
    if ((err as { code?: string } | null)?.code === "resource_missing") return json({ error: "not_found" }, 404);
    const message = err instanceof Error ? err.message : "stripe_error";
    return json({ error: "stripe_error", detail: message.slice(0, 200) }, 502);
  }
}

/** The portal that signed the call: PORTAL_EVENTS_URL's origin, so Stripe only ever sends clients back there. */
function portalReturnUrl(): string | null {
  try {
    const u = new URL(process.env.PORTAL_EVENTS_URL?.trim() ?? "");
    return u.protocol === "https:" ? `${u.origin}/portal/commercial` : null;
  } catch {
    return null;
  }
}

export const GET = (request: Request): Promise<Response> => handle(request, "GET");
export const POST = (request: Request): Promise<Response> => handle(request, "POST");
