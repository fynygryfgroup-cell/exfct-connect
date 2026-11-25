import { NextResponse } from "next/server";
import { sameOriginJson } from "@/lib/accounts/http";
import { initiateDeal, type InitiateBody } from "@/lib/onboarding-initiate";
import { fetchPublicPlans } from "@/lib/public-plans";

export const runtime = "edge";

/**
 * Same-origin entry for the public order configurator. Prices are never taken
 * from the browser: plan and add-on amounts are resolved from the public
 * catalogue (Pricing Schedule 2026.1 on rtfct.net), then the deal is opened by
 * the same code path as the bearer `/api/onboarding/initiate`.
 */
export async function POST(request: Request): Promise<Response> {
  if (!sameOriginJson(request)) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  let body: InitiateBody;
  try {
    body = (await request.json()) as InitiateBody;
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }
  const catalogue = await fetchPublicPlans();
  if (!catalogue) return NextResponse.json({ error: "catalogue_unavailable" }, { status: 503 });

  const code = typeof body.planCode === "string" ? body.planCode.trim() : "";
  const prices = [...catalogue.record, ...catalogue.clearance].flatMap((p) => [
    { ...p.yearly, name: p.name },
    { ...p.monthly, name: p.name },
  ]);
  const price = prices.find((p) => p.code === code);
  if (!price) return NextResponse.json({ error: "validation_failed" }, { status: 400 });

  const addonCode = Array.isArray(body.addons) ? String((body.addons[0] as { code?: unknown })?.code ?? "") : "";
  const addonPrice = catalogue.addons.flatMap((a) => [a.yearly, a.monthly]).find((p) => p.code === addonCode);
  if (addonCode && !addonPrice) return NextResponse.json({ error: "validation_failed" }, { status: 400 });

  return initiateDeal(
    {
      ...body,
      planName: price.name,
      amountCents: Math.round(price.amount * 100),
      addons: addonPrice ? [{ code: addonPrice.code, amountCents: Math.round(addonPrice.amount * 100) }] : [],
    },
    new URL(request.url).origin,
  );
}
