import { describe, expect, it } from "vitest";
import { buildReport, custodyIntact, parsePeriod, projectRecord, type LedgerRow } from "../src/export";

function row(seq: number, over: Partial<LedgerRow> = {}): LedgerRow {
  return {
    id: `art-${seq}`,
    ts: `2026-11-0${seq}T12:00:00.000Z`,
    kind: "decision",
    subjecttype: "inference",
    subjectid: "agent-1",
    phase: "pre",
    mode: "AUDIT",
    outcome: seq === 2 ? "block" : "allow",
    enforced: seq === 2 ? 1 : 0,
    risk: 10 * seq,
    seq,
    prev: seq === 1 ? null : `h${seq - 1}`,
    hash: `h${seq}`,
    ...over,
  };
}

const PERIOD = parsePeriod("2026-11-01", "2026-11-30")!;
const ROWS = [row(1), row(2), row(3)];
const SECRET_KEYS = ["seq", "prev", "hash", "body"];

function leaks(value: unknown): string[] {
  const text = JSON.stringify(value);
  const found = SECRET_KEYS.filter((k) => text.includes(`"${k}"`));
  for (const r of ROWS) if (text.includes(`"${r.hash}"`)) found.push(r.hash);
  return found;
}

describe("projection boundary", () => {
  it("never copies chain internals into any report", () => {
    for (const type of ["record-ledger", "clearance-decisions", "chain-of-custody", "full-export"] as const) {
      const report = buildReport({ type, tenant: "acme-1", period: PERIOD, rows: ROWS, truncated: false, now: new Date(0) });
      expect(leaks(report)).toEqual([]);
    }
  });

  it("projects only allowlisted fields", () => {
    expect(Object.keys(projectRecord(row(1))).sort()).toEqual(
      ["enforced", "kind", "mode", "outcome", "phase", "recordId", "risk", "sealedAt", "subjectId", "subjectType"].sort(),
    );
  });
});

describe("reports", () => {
  it("summarises clearance outcomes and flags non-allow decisions", () => {
    const r = buildReport({ type: "clearance-decisions", tenant: "acme-1", period: PERIOD, rows: ROWS, truncated: false, now: new Date(0) });
    expect(r.clearance?.byOutcome).toEqual({ allow: 2, block: 1 });
    expect(r.clearance?.enforced).toBe(1);
    expect(r.clearance?.flagged.map((f) => f.recordId)).toEqual(["art-2"]);
    expect(r.records).toBeUndefined();
  });

  it("attests custody without exposing links", () => {
    expect(custodyIntact(ROWS)).toBe(true);
    expect(custodyIntact([row(1), row(2, { prev: "other" })])).toBe(false);
    expect(custodyIntact([row(1), row(3)])).toBe(false);
    const r = buildReport({ type: "chain-of-custody", tenant: "acme-1", period: PERIOD, rows: [], truncated: false, now: new Date(0) });
    expect(r.custody?.integrity).toBe("empty");
  });

  it("full export carries all three sections", () => {
    const r = buildReport({ type: "full-export", tenant: "acme-1", period: PERIOD, rows: ROWS, truncated: true, now: new Date(0) });
    expect(r.records).toHaveLength(3);
    expect(r.clearance).toBeDefined();
    expect(r.custody?.integrity).toBe("verified");
    expect(r.truncated).toBe(true);
  });
});

describe("parsePeriod", () => {
  it("accepts inclusive day ranges up to a year", () => {
    expect(parsePeriod("2026-11-01", "2026-11-30")).toMatchObject({ fromTs: "2026-11-01T00:00:00.000Z", toTs: "2026-12-01T00:00:00.000Z" });
  });
  it("rejects bad input", () => {
    expect(parsePeriod("2026-11-30", "2026-11-01")).toBeNull();
    expect(parsePeriod("2025-01-01", "2026-11-01")).toBeNull();
    expect(parsePeriod("nov", "2026-11-01")).toBeNull();
  });
});
