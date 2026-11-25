import { NextResponse } from "next/server";
import { currentLagoUsage } from "@/lib/lago";
import { NO_STORE, portalMember } from "@/lib/portal-auth";
import { listEngagements } from "@/lib/portal-store";
import { getDeal } from "@/lib/onboarding-store";

export const runtime = "edge";

/** Lago current-period usage for the org's active engagement. */
export async function GET(): Promise<Response> {
  const auth = await portalMember();
  if ("response" in auth) return auth.response;
  const engagement = (await listEngagements(auth.member.clientOrg.id)).find((e) => e.dealId);
  const deal = engagement?.dealId ? await getDeal(engagement.dealId) : null;
  if (!deal?.lagoSubscriptionId) return NextResponse.json({ error: "no_subscription" }, { status: 404, headers: NO_STORE });
  const usage = await currentLagoUsage(deal.id, deal.lagoSubscriptionId, deal.planCode);
  if (!usage.configured) return NextResponse.json({ error: "lago_not_configured" }, { status: 503, headers: NO_STORE });
  if (!usage.ok) return NextResponse.json({ error: usage.error }, { status: 502, headers: NO_STORE });
  return NextResponse.json({ ok: true, meters: usage.meters }, { headers: NO_STORE });
}
