import { prisma } from "@/lib/prisma";

export type FunnelEventInput = {
  dealId?: string | null;
  kind: string;
  planCode?: string | null;
  company?: string | null;
  contactEmail?: string | null;
  amountCents?: number | null;
  detail?: Record<string, unknown> | null;
};

export async function ensureFunnelTable(): Promise<void> {
  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS funnel_events (
      id TEXT PRIMARY KEY,
      deal_id TEXT,
      kind TEXT NOT NULL,
      plan_code TEXT,
      company TEXT,
      contact_email TEXT,
      amount_cents INTEGER,
      detail_json TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL
    )
  `);
  await prisma.$executeRawUnsafe(
    `CREATE INDEX IF NOT EXISTS idx_funnel_events_created ON funnel_events(created_at DESC)`,
  );
  await prisma.$executeRawUnsafe(
    `CREATE INDEX IF NOT EXISTS idx_funnel_events_deal ON funnel_events(deal_id)`,
  );
}

function detailJson(detail: Record<string, unknown> | null | undefined): string {
  const serialized = JSON.stringify(detail ?? {});
  if (serialized.length <= 4000) return serialized;
  return JSON.stringify({ truncated: true });
}

export async function recordFunnelEvent(input: FunnelEventInput): Promise<void> {
  try {
    await ensureFunnelTable();
    await prisma.$executeRaw`
      INSERT INTO funnel_events (
        id, deal_id, kind, plan_code, company, contact_email, amount_cents, detail_json, created_at
      ) VALUES (
        ${crypto.randomUUID()},
        ${input.dealId ?? null},
        ${input.kind},
        ${input.planCode ?? null},
        ${input.company ?? null},
        ${input.contactEmail ?? null},
        ${input.amountCents ?? null},
        ${detailJson(input.detail)},
        ${new Date().toISOString()}
      )
    `;
  } catch (error) {
    console.error("funnel_event_record_failed", error);
  }
}
