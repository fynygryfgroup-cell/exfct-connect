import { NextResponse } from "next/server";
import { markBriefingRequestedIfEligible, parseSandboxHash } from "@/lib/pro-crm-targets";
import { fireProCrmBriefingRequestedWebhook } from "@/lib/pro-crm-webhooks";

export const runtime = "nodejs";

type Ctx = { params: { hash: string } };

function resolveHash(ctx: Ctx): string | null {
  return parseSandboxHash(ctx.params.hash ?? "");
}

export async function POST(_request: Request, context: Ctx): Promise<Response> {
  const hash = resolveHash(context);
  if (!hash) return NextResponse.json({ error: "invalid_hash" }, { status: 400 });

  const result = await markBriefingRequestedIfEligible(hash);
  if (!result.ok) {
    const status =
      result.reason === "not_found"
        ? 404
        : result.reason === "disposition_closed" || result.reason === "sandbox_expired"
          ? 410
          : result.reason === "already_requested"
            ? 409
            : result.reason === "view_required"
              ? 428
              : 400;
    return NextResponse.json({ error: result.reason }, { status });
  }

  fireProCrmBriefingRequestedWebhook({
    sandbox_url_hash: hash,
    status: "BRIEFING_REQUESTED",
    gc_email: result.gcEmail,
    briefing_lane: "architectural",
  });

  return NextResponse.json({ ok: true, status: "BRIEFING_REQUESTED" });
}
