import { NextResponse } from "next/server";
import { bearerOk } from "@/lib/auth";
import { libreSignConfig, signerUrl } from "@/lib/libresign";
import { advance } from "@/lib/onboarding-advance";
import { getDeal } from "@/lib/onboarding-store";

export const runtime = "edge";

export async function GET(request: Request): Promise<Response> {
  if (!bearerOk(request)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const dealId = new URL(request.url).searchParams.get("dealId")?.trim() ?? "";
  if (!dealId) return NextResponse.json({ error: "missing_deal_id" }, { status: 400 });

  const deal = await getDeal(dealId);
  if (!deal) return NextResponse.json({ error: "not_found" }, { status: 404 });

  await advance(deal);
  const current = (await getDeal(dealId)) ?? deal;
  const cfg = libreSignConfig();

  return NextResponse.json({
    ok: true,
    dealId: current.id,
    state: current.state,
    signUrl:
      cfg && current.libresignSignRequestUuid && current.state === "schedules_assembled"
        ? signerUrl(cfg, current.libresignSignRequestUuid)
        : null,
    planCode: current.planCode,
    planName: current.planName,
    company: current.company,
    contactEmail: current.contactEmail,
    invoiced: Boolean(current.stripeSubscriptionId || current.lagoSubscriptionId),
    provisioned: current.state === "provisioned",
    error: current.error,
    updatedAt: current.updatedAt,
  });
}
