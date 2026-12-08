import { NextResponse } from "next/server";
import { scheduleById } from "@/lib/legal";
import { libreSignConfig, signerUrl } from "@/lib/libresign";
import { advance, portalSignupUrl } from "@/lib/onboarding-advance";
import { getDeal } from "@/lib/onboarding-store";
import { stripeConfigured } from "@/lib/stripe";

export const runtime = "edge";

const NO_STORE = { "cache-control": "no-store" };

/**
 * Buyer-facing deal view for the legal and checkout pages. The deal id is an
 * unguessable UUID returned only to whoever placed the order; nothing billing-
 * or tenant-sensitive beyond what the signer already holds is returned.
 */
export async function GET(_request: Request, ctx: { params: { dealId: string } }): Promise<Response> {
  const dealId = ctx.params.dealId?.trim() ?? "";
  if (!/^[0-9a-f-]{36}$/.test(dealId)) return NextResponse.json({ error: "not_found" }, { status: 404, headers: NO_STORE });
  const deal = await getDeal(dealId);
  if (!deal) return NextResponse.json({ error: "not_found" }, { status: 404, headers: NO_STORE });

  await advance(deal);
  const current = (await getDeal(dealId)) ?? deal;
  const cfg = libreSignConfig();
  return NextResponse.json(
    {
      ok: true,
      dealId: current.id,
      state: current.state,
      company: current.company,
      planName: current.planName,
      amountCents: current.amountCents + current.tribunalCents,
      interval: current.interval,
      schedules: current.schedules.map((id) => ({ id, title: scheduleById(id)?.title ?? id })),
      signUrl:
        cfg && current.libresignSignRequestUuid && current.state === "schedules_assembled"
          ? signerUrl(cfg, current.libresignSignRequestUuid)
          : null,
      invoiced: Boolean(current.stripeSubscriptionId || current.lagoSubscriptionId),
      stripe: stripeConfigured(),
      paymentCaptured: Boolean(current.paymentCapturedAt),
      portalUrl: current.state === "plan_configured" || current.state === "schedules_assembled" ? null : portalSignupUrl(current.contactEmail),
      error: current.error,
    },
    { headers: NO_STORE },
  );
}
