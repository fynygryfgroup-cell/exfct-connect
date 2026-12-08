import { NextResponse } from "next/server";
import { sameOriginJson } from "@/lib/accounts/http";
import { initiateDeal, type InitiateBody } from "@/lib/onboarding-initiate";
import { fetchPublicPlans } from "@/lib/public-plans";

export const runtime = "edge";

/**
 * Same-origin entry for the public order configurator. Prices are never taken
 * from the browser: plan and add-on amounts are resolved from the public
 * catalogue (Pricing Schedule 2026.2 on exfct.com), then the deal is opened by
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

  const addonPrices = catalogue.addons.flatMap((a) => [a.yearly, a.monthly]);
  const requested = Array.isArray(body.addons) ? body.addons.map((a) => String((a as { code?: unknown })?.code ?? "")) : [];
  const addons = requested.map((c) => addonPrices.find((p) => p.code === c));
  if (addons.some((p) => !p)) return NextResponse.json({ error: "validation_failed" }, { status: 400 });

  return initiateDeal(
    {
      ...body,
      planName: price.name,
      amountCents: Math.round(price.amount * 100),
      addons: addons.map((p) => ({ code: p!.code, amountCents: Math.round(p!.amount * 100) })),
    },
    new URL(request.url).origin,
  );
}
