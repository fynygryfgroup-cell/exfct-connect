import { NextResponse } from "next/server";
import { bearerOk } from "@/lib/auth";
import { ensureFunnelTable } from "@/lib/funnel";
import { ensureOnboardingTable } from "@/lib/onboarding-store";
import { prisma } from "@/lib/prisma";

export const runtime = "edge";

type CountRow = { kind?: string; state?: string; count: number };
type TotalRow = { total: number | null };
type RecentRow = {
  id: string;
  deal_id: string | null;
  kind: string;
  plan_code: string | null;
  company: string | null;
  contact_email: string | null;
  amount_cents: number | null;
  detail_json: string;
  created_at: string;
};

function parseSafeDetail(raw: string): Record<string, string> {
  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const detail: Record<string, string> = {};
    for (const key of ["reason", "status"]) {
      if (typeof parsed?.[key] === "string" || typeof parsed?.[key] === "number") {
        detail[key] = String(parsed[key]);
      }
    }
    return detail;
  } catch {
    return {};
  }
}

export async function GET(request: Request): Promise<Response> {
  if (!bearerOk(request)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  await ensureFunnelTable();
  await ensureOnboardingTable();
  const totals = await prisma.$queryRaw<CountRow[]>`
    SELECT kind, COUNT(*) AS count
    FROM funnel_events
    GROUP BY kind
  `;
  const deals = await prisma.$queryRaw<CountRow[]>`
    SELECT state, COUNT(*) AS count
    FROM onboarding_deals
    GROUP BY state
  `;
  const invoiced = await prisma.$queryRaw<TotalRow[]>`
    SELECT COALESCE(SUM(amount_cents), 0) AS total
    FROM funnel_events
    WHERE kind = 'invoice_created'
  `;
  const recent = await prisma.$queryRaw<RecentRow[]>`
    SELECT id, deal_id, kind, plan_code, company, contact_email, amount_cents, detail_json, created_at
    FROM funnel_events
    ORDER BY created_at DESC
    LIMIT 50
  `;

  const totalsByKind: Record<string, number> = {};
  for (const row of totals) totalsByKind[row.kind ?? ""] = Number(row.count);
  const dealsByState: Record<string, number> = {};
  for (const row of deals) dealsByState[row.state ?? ""] = Number(row.count);

  return NextResponse.json({
    ok: true,
    totals_by_kind: totalsByKind,
    deals_by_state: dealsByState,
    invoiced_total_cents: Number(invoiced[0]?.total ?? 0),
    recent: recent.map((row) => ({
      id: row.id,
      deal_id: row.deal_id,
      kind: row.kind,
      plan_code: row.plan_code,
      company: row.company,
      contact_email: row.contact_email,
      amount_cents: row.amount_cents === null ? null : Number(row.amount_cents),
      detail: parseSafeDetail(row.detail_json),
      created_at: row.created_at,
    })),
  });
}
