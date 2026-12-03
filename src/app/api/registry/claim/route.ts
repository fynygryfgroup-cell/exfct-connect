import { NextResponse } from "next/server";
import { claimTokenHash } from "@/lib/interceptor-tenant";
import { getStripeClient } from "@/lib/stripe";
import { completeRegistryPayment } from "@/lib/registry-payment";
import { orderInvoices, syncOrder } from "@/lib/registry-billing";
import {
  CLAIM_COOKIE,
  getRegistryOrder,
  issueRegistryKey,
  registryApi,
  reopenRegistryClaim,
  setRegistryKey,
  spendRegistryClaim,
} from "@/lib/registry-orders";

export const runtime = "edge";
const NO_STORE = { "cache-control": "no-store" };

/**
 * The welcome page opens the key once. The browser that signed holds the claim cookie;
 * payment is read from the webhook or, if it has not arrived yet, from the Checkout Session.
 */
export async function POST(request: Request): Promise<Response> {
  const body = (await request.json().catch(() => ({}))) as { order?: unknown };
  const id = typeof body.order === "string" ? body.order : "";
  const cookie = request.headers.get("cookie") ?? "";
  const token = /^rr-[0-9a-f-]{36}$/.test(id) ? (new RegExp(`(?:^|;\\s*)${CLAIM_COOKIE}-${id}=([0-9a-f]{64})`).exec(cookie)?.[1] ?? "") : "";
  let order = /^rr-[0-9a-f-]{36}$/.test(id) ? await getRegistryOrder(id) : null;
  // The claim cookie is deleted when the key opens, so a reload of an opened order has none.
  if (order?.keyId) return NextResponse.json({ error: "key_already_opened" }, { status: 410, headers: NO_STORE });
  if (!token) {
    return NextResponse.json({ error: "open_on_the_signing_browser" }, { status: 400, headers: NO_STORE });
  }
  if (!order) return NextResponse.json({ error: "unknown_order" }, { status: 404, headers: NO_STORE });
  if (order.claimHash !== (await claimTokenHash(token))) {
    return NextResponse.json({ error: "open_on_the_signing_browser" }, { status: 400, headers: NO_STORE });
  }
  if (order.state !== "paid" && order.plan === "enterprise") {
    await syncOrder(id).catch(() => null);
    order = await getRegistryOrder(id);
    if (order?.state !== "paid") {
      const first = (await orderInvoices(id)).find((i) => i.kind === "fee" && i.seq === 1);
      return NextResponse.json(
        { error: "invoice_open", invoiceNumber: first?.number ?? null, amountCents: first?.amountCents ?? null, dueDate: first?.dueDate ?? null, email: order?.email ?? null, sent: first?.status === "sent" },
        { status: 202, headers: NO_STORE },
      );
    }
  }
  if (order.state !== "paid") {
    const stripe = getStripeClient();
    const session = stripe && order.stripeSessionId ? await stripe.checkout.sessions.retrieve(order.stripeSessionId) : null;
    if (session?.metadata?.registry_order_id === id && session.payment_status === "paid") {
      await completeRegistryPayment(id, String(session.subscription ?? session.id)).catch(() => false);
    }
    order = await getRegistryOrder(id);
    if (order?.state !== "paid") return NextResponse.json({ error: "payment_pending" }, { status: 202, headers: NO_STORE });
  }
  if (order.keyId) return NextResponse.json({ error: "key_already_opened" }, { status: 410, headers: NO_STORE });
  if (!(await spendRegistryClaim(id, await claimTokenHash(token)))) {
    return NextResponse.json({ error: "key_already_opened" }, { status: 410, headers: NO_STORE });
  }
  const issued = await issueRegistryKey(order);
  if (!issued.ok) {
    await reopenRegistryClaim(id);
    return NextResponse.json({ error: "issue_failed_retry" }, { status: 502, headers: NO_STORE });
  }
  await setRegistryKey(id, issued.keyId);
  const res = NextResponse.json({ key: issued.key, keyId: issued.keyId, tier: issued.tier, api: registryApi() }, { headers: NO_STORE });
  res.cookies.delete(`${CLAIM_COOKIE}-${id}`);
  return res;
}
