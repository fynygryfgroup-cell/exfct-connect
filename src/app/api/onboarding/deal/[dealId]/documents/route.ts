import { NextResponse } from "next/server";
import { recordFunnelEvent } from "@/lib/funnel";
import { buildOrderFormText, packetDocuments, parseDealOptions, schedulesForDeal, type OrderFormInput } from "@/lib/onboarding-contract";
import { resolveAddOn, resolveOnboardingPlan } from "@/lib/onboarding-plans";
import { getDeal, type OnboardingDeal } from "@/lib/onboarding-store";

export const runtime = "edge";

const NO_STORE = { "cache-control": "no-store" };
const DEAL = /^[0-9a-f-]{36}$/;

/** Order Form for deals assembled before its packet text was kept, rebuilt from the stored order. */
function rebuiltOrderForm(deal: OnboardingDeal): string {
  const plan = resolveOnboardingPlan(deal.planCode);
  let raw: { addons?: { code?: unknown; amountCents?: unknown }[] } = {};
  try {
    raw = JSON.parse(deal.optionsJson || "{}") as typeof raw;
  } catch {
    /* keep defaults */
  }
  const interval = deal.interval === "yearly" ? "yearly" : "monthly";
  const named = (code: string, amountCents: number) => ({
    name: (plan && resolveAddOn(code, plan)?.name) || code,
    code,
    amountCents,
  });
  const addons: OrderFormInput["addons"] = [
    ...(deal.tribunal ? [named(deal.tribunal, deal.tribunalCents)] : []),
    ...(raw.addons ?? []).flatMap((a) => (typeof a.code === "string" && typeof a.amountCents === "number" ? [named(a.code, a.amountCents)] : [])),
  ];
  return buildOrderFormText({
    dealId: deal.id,
    company: deal.company,
    contactName: deal.contactName,
    contactEmail: deal.contactEmail,
    planName: deal.planName,
    planCode: deal.planCode,
    amountCents: deal.amountCents,
    interval,
    whiteLabel: deal.whiteLabel,
    addons,
    options: parseDealOptions(raw),
    createdAt: Number.isNaN(Date.parse(String(deal.createdAt))) ? String(deal.createdAt) : new Date(String(deal.createdAt)).toISOString(),
  });
}

/** The deal's packet, one document at a time, for the REVIEW step. */
export async function GET(_request: Request, ctx: { params: { dealId: string } }): Promise<Response> {
  const dealId = ctx.params.dealId?.trim() ?? "";
  const deal = DEAL.test(dealId) ? await getDeal(dealId) : null;
  if (!deal) return NextResponse.json({ error: "not_found" }, { status: 404, headers: NO_STORE });
  const schedules = deal.schedules.length
    ? deal.schedules
    : schedulesForDeal({ planCode: deal.planCode, interval: deal.interval === "yearly" ? "yearly" : "monthly", options: parseDealOptions(JSON.parse(deal.optionsJson || "{}")) });
  return NextResponse.json(
    { ok: true, documents: packetDocuments(deal.orderFormText ?? rebuiltOrderForm(deal), schedules) },
    { headers: NO_STORE },
  );
}

/** Records that the signer confirmed reading one document of the packet. */
export async function POST(request: Request, ctx: { params: { dealId: string } }): Promise<Response> {
  const dealId = ctx.params.dealId?.trim() ?? "";
  const deal = DEAL.test(dealId) ? await getDeal(dealId) : null;
  if (!deal) return NextResponse.json({ error: "not_found" }, { status: 404, headers: NO_STORE });
  const body = (await request.json().catch(() => ({}))) as { documentId?: unknown };
  const documentId = typeof body.documentId === "string" ? body.documentId.slice(0, 64) : "";
  if (!documentId) return NextResponse.json({ error: "validation_failed" }, { status: 400, headers: NO_STORE });
  await recordFunnelEvent({
    dealId,
    kind: "document_reviewed",
    planCode: deal.planCode,
    company: deal.company,
    contactEmail: deal.contactEmail,
    detail: { documentId },
  });
  return NextResponse.json({ ok: true }, { headers: NO_STORE });
}
