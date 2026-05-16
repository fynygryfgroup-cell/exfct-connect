import { NextResponse } from "next/server";
import {
  findProCrmTargetBySandboxHash,
  isSandboxExpired,
  parseGapAnalysisPayload,
  parseSandboxHash,
  transitionProvisionedToViewedIfNeeded,
} from "@/lib/pro-crm-targets";
import { fireProCrmSandboxStatusWebhook } from "@/lib/pro-crm-webhooks";

export const runtime = "nodejs";

type Ctx = { params: { hash: string } };

function resolveHash(ctx: Ctx): string | null {
  return parseSandboxHash(ctx.params.hash ?? "");
}

export async function GET(_request: Request, context: Ctx): Promise<Response> {
  const hash = resolveHash(context);
  if (!hash) return NextResponse.json({ error: "invalid_hash" }, { status: 400 });

  const row = await findProCrmTargetBySandboxHash(hash);
  if (!row || row.status === "WIPED" || row.gap_analysis_payload == null) {
    return NextResponse.json({ error: "disposition_unavailable" }, { status: 410 });
  }
  if (isSandboxExpired(row.expiration_date)) {
    return NextResponse.json({ error: "sandbox_expired" }, { status: 410 });
  }

  const gap = parseGapAnalysisPayload(row.gap_analysis_payload);
  if (!gap) return NextResponse.json({ error: "payload_unreadable" }, { status: 500 });

  return NextResponse.json({
    status: row.status,
    expiration_date: row.expiration_date,
    gap_analysis: gap,
  });
}

export async function PATCH(_request: Request, context: Ctx): Promise<Response> {
  const hash = resolveHash(context);
  if (!hash) return NextResponse.json({ error: "invalid_hash" }, { status: 400 });

  const current = await findProCrmTargetBySandboxHash(hash);
  if (!current || current.status === "WIPED" || current.gap_analysis_payload == null) {
    return NextResponse.json({ error: "disposition_unavailable" }, { status: 410 });
  }
  if (isSandboxExpired(current.expiration_date)) {
    return NextResponse.json({ error: "sandbox_expired" }, { status: 410 });
  }

  const { transitioned, row } = await transitionProvisionedToViewedIfNeeded(hash);
  if (transitioned && row) {
    fireProCrmSandboxStatusWebhook({
      sandbox_url_hash: hash,
      status: "VIEWED",
      previous_status: "PROVISIONED",
    });
  }

  return NextResponse.json({ ok: true, status: row?.status ?? current.status });
}
