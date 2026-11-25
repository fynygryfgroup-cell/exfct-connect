/**
 * Schedule E projections. The allowlist below is the whole client-facing
 * surface: ledger bodies, sequence numbers and chain links are read only to
 * attest integrity server-side and are never copied into an export.
 */

export const EXPORT_SCHEMA = "rtfct-export/1";

export const REPORT_TYPES = ["record-ledger", "clearance-decisions", "chain-of-custody", "full-export"] as const;
export type ReportType = (typeof REPORT_TYPES)[number];

/** Columns read from `artifact`; `seq`, `prev` and `hash` stay inside this worker. */
export const LEDGER_COLUMNS = "id, ts, kind, subjecttype, subjectid, phase, mode, outcome, enforced, risk, seq, prev, hash";

export type LedgerRow = {
  id: string;
  ts: string;
  kind: string;
  subjecttype: string;
  subjectid: string;
  phase: string | null;
  mode: string;
  outcome: string | null;
  enforced: number | null;
  risk: number | null;
  seq: number;
  prev: string | null;
  hash: string;
};

export type ClientRecord = {
  recordId: string;
  sealedAt: string;
  kind: string;
  subjectType: string;
  subjectId: string;
  phase: string | null;
  mode: string;
  outcome: string | null;
  enforced: boolean | null;
  risk: number | null;
};

export function projectRecord(r: LedgerRow): ClientRecord {
  return {
    recordId: r.id,
    sealedAt: r.ts,
    kind: r.kind,
    subjectType: r.subjecttype,
    subjectId: r.subjectid,
    phase: r.phase,
    mode: r.mode,
    outcome: r.outcome,
    enforced: r.enforced === null ? null : r.enforced === 1,
    risk: r.risk,
  };
}

export type Period = { from: string; to: string; fromTs: string; toTs: string };

const DAY = /^\d{4}-\d{2}-\d{2}$/;

/** Inclusive calendar-day period; `toTs` is the exclusive start of the day after `to`. */
export function parsePeriod(from: unknown, to: unknown): Period | null {
  if (typeof from !== "string" || typeof to !== "string" || !DAY.test(from) || !DAY.test(to)) return null;
  const start = Date.parse(`${from}T00:00:00Z`);
  const end = Date.parse(`${to}T00:00:00Z`);
  if (Number.isNaN(start) || Number.isNaN(end) || end < start || end - start > 366 * 86_400_000) return null;
  return { from, to, fromTs: new Date(start).toISOString(), toTs: new Date(end + 86_400_000).toISOString() };
}

/** Whether each row links to the one before it. Only the verdict is exported. */
export function custodyIntact(rows: readonly LedgerRow[]): boolean {
  return rows.every((r, i) => {
    const before = rows[i - 1];
    return !before || (r.seq === before.seq + 1 && r.prev === before.hash);
  });
}

const FLAGGED = new Set(["alert", "redact", "hold", "block"]);

function countBy(rows: readonly LedgerRow[], pick: (r: LedgerRow) => string | null): Record<string, number> {
  const out: Record<string, number> = {};
  for (const r of rows) {
    const k = pick(r) ?? "none";
    out[k] = (out[k] ?? 0) + 1;
  }
  return out;
}

export type Report = {
  schema: typeof EXPORT_SCHEMA;
  report: ReportType;
  tenant: string;
  period: { from: string; to: string };
  generatedAt: string;
  recordCount: number;
  truncated: boolean;
  records?: ClientRecord[];
  clearance?: {
    byOutcome: Record<string, number>;
    byPhase: Record<string, number>;
    byMode: Record<string, number>;
    enforced: number;
    flagged: ClientRecord[];
  };
  custody?: {
    integrity: "verified" | "discontinuity" | "empty";
    firstSealedAt: string | null;
    lastSealedAt: string | null;
    records: Pick<ClientRecord, "recordId" | "sealedAt" | "kind" | "subjectType" | "subjectId">[];
  };
};

export function buildReport(input: {
  type: ReportType;
  tenant: string;
  period: Period;
  rows: readonly LedgerRow[];
  truncated: boolean;
  now: Date;
}): Report {
  const { type, rows } = input;
  const all = type === "full-export";
  const report: Report = {
    schema: EXPORT_SCHEMA,
    report: type,
    tenant: input.tenant,
    period: { from: input.period.from, to: input.period.to },
    generatedAt: input.now.toISOString(),
    recordCount: rows.length,
    truncated: input.truncated,
  };
  if (all || type === "record-ledger") report.records = rows.map(projectRecord);
  if (all || type === "clearance-decisions") {
    report.clearance = {
      byOutcome: countBy(rows, (r) => r.outcome),
      byPhase: countBy(rows, (r) => r.phase),
      byMode: countBy(rows, (r) => r.mode),
      enforced: rows.filter((r) => r.enforced === 1).length,
      flagged: rows.filter((r) => r.outcome !== null && FLAGGED.has(r.outcome)).map(projectRecord),
    };
  }
  if (all || type === "chain-of-custody") {
    report.custody = {
      integrity: rows.length === 0 ? "empty" : custodyIntact(rows) ? "verified" : "discontinuity",
      firstSealedAt: rows[0]?.ts ?? null,
      lastSealedAt: rows[rows.length - 1]?.ts ?? null,
      records: rows.map((r) => ({ recordId: r.id, sealedAt: r.ts, kind: r.kind, subjectType: r.subjecttype, subjectId: r.subjectid })),
    };
  }
  return report;
}
