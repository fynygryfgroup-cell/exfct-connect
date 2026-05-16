import { prisma } from "@/lib/prisma";

/** Aligns with D1 CHECK constraint on `pro_crm_targets.status`. */
export const PRO_CRM_TARGET_STATUSES = [
  "PROVISIONED",
  "VIEWED",
  "EXPIRED",
  "WIPED",
  "BRIEFING_REQUESTED",
] as const;

export type ProCrmTargetStatus = (typeof PRO_CRM_TARGET_STATUSES)[number];

export const SANDBOX_HASH_PATTERN = /^[a-zA-Z0-9_-]{16,128}$/;

export type GapAnalysisPayload = {
  executive_summary?: string;
  findings?: Array<{ title?: string; severity?: string; detail?: string }>;
  metrics?: Record<string, string | number>;
};

export function parseSandboxHash(raw: string): string | null {
  const h = raw.trim();
  return SANDBOX_HASH_PATTERN.test(h) ? h : null;
}

export function isSandboxExpired(expirationIso: string): boolean {
  const t = Date.parse(expirationIso);
  return Number.isFinite(t) && t <= Date.now();
}

export function parseGapAnalysisPayload(raw: string | null): GapAnalysisPayload | null {
  if (!raw || !raw.trim()) return null;
  try {
    const v = JSON.parse(raw) as unknown;
    return v && typeof v === "object" ? (v as GapAnalysisPayload) : null;
  } catch {
    return null;
  }
}

async function ensureProCrmTargetsTable(): Promise<void> {
  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS pro_crm_targets (
      id TEXT NOT NULL PRIMARY KEY,
      sandbox_url_hash TEXT NOT NULL UNIQUE,
      status TEXT NOT NULL DEFAULT 'PROVISIONED',
      expiration_date TEXT NOT NULL,
      gc_email TEXT NOT NULL,
      gap_analysis_payload TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      CONSTRAINT pro_crm_targets_status_chk CHECK (
        status IN ('PROVISIONED', 'VIEWED', 'EXPIRED', 'WIPED', 'BRIEFING_REQUESTED')
      )
    )
  `);
  await prisma.$executeRawUnsafe(
    `CREATE INDEX IF NOT EXISTS idx_pro_crm_targets_expiration ON pro_crm_targets (expiration_date)`,
  );
  await prisma.$executeRawUnsafe(
    `CREATE INDEX IF NOT EXISTS idx_pro_crm_targets_status ON pro_crm_targets (status)`,
  );
}

export type ProCrmTargetPublicRow = {
  id: string;
  sandbox_url_hash: string;
  status: string;
  expiration_date: string;
  gap_analysis_payload: string | null;
};

export async function findProCrmTargetBySandboxHash(hash: string): Promise<ProCrmTargetPublicRow | null> {
  await ensureProCrmTargetsTable();
  const rows = await prisma.$queryRaw<ProCrmTargetPublicRow[]>`
    SELECT id, sandbox_url_hash, status, expiration_date, gap_analysis_payload
    FROM pro_crm_targets
    WHERE sandbox_url_hash = ${hash}
    LIMIT 1
  `;
  return rows[0] ?? null;
}

export async function findProCrmTargetGcEmail(id: string): Promise<string | null> {
  await ensureProCrmTargetsTable();
  const rows = await prisma.$queryRaw<{ gc_email: string }[]>`
    SELECT gc_email FROM pro_crm_targets WHERE id = ${id} LIMIT 1
  `;
  const row = rows[0];
  return row?.gc_email?.trim() ? row.gc_email.trim() : null;
}

/**
 * First-load telemetry: PROVISIONED → VIEWED. Idempotent for later loads.
 * Returns whether a transition occurred (used to gate webhook emission).
 */
export async function transitionProvisionedToViewedIfNeeded(hash: string): Promise<{
  transitioned: boolean;
  row: ProCrmTargetPublicRow | null;
}> {
  await ensureProCrmTargetsTable();
  const before = await findProCrmTargetBySandboxHash(hash);
  if (!before || before.status !== "PROVISIONED") {
    return { transitioned: false, row: before };
  }
  if (isSandboxExpired(before.expiration_date)) {
    return { transitioned: false, row: before };
  }

  await prisma.$executeRaw`
    UPDATE pro_crm_targets
    SET status = 'VIEWED', updated_at = datetime('now')
    WHERE sandbox_url_hash = ${hash} AND status = 'PROVISIONED'
  `;

  const after = await findProCrmTargetBySandboxHash(hash);
  return { transitioned: true, row: after };
}

export async function markBriefingRequestedIfEligible(hash: string): Promise<
  | { ok: true; previousStatus: string; gcEmail: string }
  | { ok: false; reason: string }
> {
  await ensureProCrmTargetsTable();
  const row = await findProCrmTargetBySandboxHash(hash);
  if (!row) return { ok: false, reason: "not_found" };
  if (row.status === "WIPED" || row.gap_analysis_payload == null) return { ok: false, reason: "disposition_closed" };
  if (isSandboxExpired(row.expiration_date)) return { ok: false, reason: "sandbox_expired" };
  if (row.status === "BRIEFING_REQUESTED") return { ok: false, reason: "already_requested" };

  if (row.status !== "VIEWED") {
    if (row.status === "PROVISIONED") return { ok: false, reason: "view_required" };
    return { ok: false, reason: "invalid_status" };
  }

  const gcEmail = await findProCrmTargetGcEmail(row.id);
  if (!gcEmail) return { ok: false, reason: "gc_missing" };

  const prev = row.status;

  await prisma.$executeRaw`
    UPDATE pro_crm_targets
    SET status = 'BRIEFING_REQUESTED', updated_at = datetime('now')
    WHERE sandbox_url_hash = ${hash}
      AND status = 'VIEWED'
      AND gap_analysis_payload IS NOT NULL
  `;

  return { ok: true, previousStatus: prev, gcEmail };
}

/** Daily disposition — expired rows cleared under zero-retention posture for gap payloads. */
export async function wipeExpiredProCrmSandboxes(): Promise<number> {
  await ensureProCrmTargetsTable();
  const result = await prisma.$executeRaw`
    UPDATE pro_crm_targets
    SET status = 'WIPED',
        gap_analysis_payload = NULL,
        updated_at = datetime('now')
    WHERE expiration_date < datetime('now')
      AND status != 'WIPED'
  `;
  return typeof result === "number" ? result : 0;
}
