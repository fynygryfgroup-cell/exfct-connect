import { NextResponse } from "next/server";
import { bearerOk } from "@/lib/auth";
import { advance } from "@/lib/onboarding-advance";
import { suspendLapsedOverages } from "@/lib/portal-infra";
import { sweepSandboxes } from "@/lib/sandbox";
import { getDeal, listAdvanceableDealIds } from "@/lib/onboarding-store";

export const runtime = "edge";

const MAX_STAGES_PER_DEAL = 4;

/**
 * Moves every in-flight deal forward without anyone watching the processing
 * page: signature -> Stripe invoice -> provisioning. Called on a schedule (Helix
 * n8n). Each deal advances one stage per step until it stops changing.
 */
export async function POST(request: Request): Promise<Response> {
  if (!bearerOk(request)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const results: Array<{ dealId: string; from: string; to: string; error: string | null }> = [];
  for (const id of await listAdvanceableDealIds()) {
    let deal = await getDeal(id);
    if (!deal) continue;
    const from = deal.state;
    for (let i = 0; i < MAX_STAGES_PER_DEAL; i++) {
      const before = deal.state;
      await advance(deal);
      const next = await getDeal(id);
      if (!next) break;
      deal = next;
      if (deal.state === before) break;
    }
    results.push({ dealId: id, from, to: deal.state, error: deal.error });
  }
  const suspended = await suspendLapsedOverages();
  const sandboxes = await sweepSandboxes();
  return NextResponse.json({ ok: true, checked: results.length, results, suspended, sandboxes });
}
