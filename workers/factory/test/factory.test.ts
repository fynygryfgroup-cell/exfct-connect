import { describe, expect, it } from "vitest";
import { INDEX_CHUNK, copyRecords, indexStatements, lockRules, objectKey, parsePeriod, sha256Hex, type ArtifactRow, type LockRule, type Plane, type Vault } from "../src/factory";

function row(seq: number): ArtifactRow {
  return { id: `art-${seq}`, seq, ts: `2026-12-0${(seq % 9) + 1}T12:00:00.000Z`, kind: "decision", subjecttype: "inference", subjectid: "agent-1", phase: "post", outcome: "allow", body: JSON.stringify({ id: `art-${seq}`, seq }) };
}

const VAULT: Vault = { tenant: "acme-1234abcd", bucket: "rtfct-vault-civitas-cust-acme-001", tenantdb: "rtfct-tnt-acme-001", tenantdbid: "db-1", retentiondays: 1095, cursor: 0, lastsha256: null, copied: 0 };

function fakePlane(opts: { failPutAt?: number; existing?: boolean; failQuery?: boolean } = {}) {
  const objects = new Map<string, Uint8Array<ArrayBuffer>>();
  const queries: { sql: string; params: (string | null)[] }[] = [];
  const locks: LockRule[][] = [];
  let puts = 0;
  const plane: Plane = {
    async putObject(_b, key, bytes) {
      puts++;
      if (opts.failPutAt === puts || objects.has(key)) return false;
      objects.set(key, bytes);
      return true;
    },
    async objectSha256(_b, key) {
      const o = objects.get(key);
      return o ? sha256Hex(o) : null;
    },
    async query(_db, sql, params) {
      if (opts.failQuery) return false;
      queries.push({ sql, params });
      return true;
    },
    async setLock(_b, rules) {
      locks.push(rules);
      return true;
    },
    async dbIdByName() {
      return "db-1";
    },
  };
  return { plane, objects, queries, locks };
}

describe("lockRules", () => {
  it("never locks for less than 1,095 days", () => {
    expect(lockRules(30, false)).toEqual([{ id: "compliance-retention", enabled: true, prefix: "", condition: { type: "Age", maxAgeSeconds: 1095 * 86400 } }]);
    expect(lockRules(1460, false)[0]!.condition).toEqual({ type: "Age", maxAgeSeconds: 1460 * 86400 });
  });
  it("adds a no-expiry rule only while held", () => {
    expect(lockRules(1095, true).map((r) => r.condition.type)).toEqual(["Age", "Indefinite"]);
  });
});

describe("objectKey", () => {
  it("matches the Interceptor VLT layout", () => {
    expect(objectKey({ id: "a1", seq: 42, ts: "2026-12-03T10:00:00.000Z" }, "acme")).toBe("rtfct/acme/2026-12/000000000042-a1.json");
  });
});

describe("indexStatements", () => {
  it("stays under the D1 bound-parameter limit", () => {
    const rows = Array.from({ length: 25 }, (_, i) => ({ recordId: `r${i}`, createdAt: "t", subjectType: "inference", subjectId: "s", phase: null, decision: null, sha256: "h", prevSha256: null, r2Key: "k" }));
    const s = indexStatements(rows);
    expect(s).toHaveLength(Math.ceil(25 / INDEX_CHUNK));
    for (const x of s) expect(x.params.length).toBeLessThanOrEqual(100);
    expect(s.flatMap((x) => x.params)).toHaveLength(25 * 9);
  });
});

describe("copyRecords", () => {
  it("stores each record, chains SHA-256 and advances the cursor", async () => {
    const { plane, objects, queries } = fakePlane();
    const r = await copyRecords(plane, VAULT, [row(1), row(2), row(3)]);
    expect(r).toMatchObject({ copied: 3, cursor: 3, error: null });
    expect(objects.size).toBe(3);
    const params = queries.flatMap((q) => q.params);
    const shas = [1, 2, 3].map((i) => params[(i - 1) * 9 + 6]);
    expect(params[7]).toBeNull();
    expect(params[16]).toBe(shas[0]);
    expect(params[25]).toBe(shas[1]);
    expect(r.lastSha256).toBe(shas[2]);
  });

  it("stops at a failed write and keeps the cursor before it", async () => {
    const { plane } = fakePlane({ failPutAt: 2 });
    const r = await copyRecords(plane, VAULT, [row(1), row(2), row(3)]);
    expect(r).toMatchObject({ copied: 1, cursor: 1, error: "r2_put_failed:2" });
  });

  it("treats an identical object already in the locked bucket as stored", async () => {
    const p = fakePlane();
    await copyRecords(p.plane, VAULT, [row(1)]);
    const r = await copyRecords(p.plane, VAULT, [row(1), row(2)]);
    expect(r).toMatchObject({ copied: 2, cursor: 2, error: null });
  });

  it("does not advance when the tenant index fails", async () => {
    const { plane } = fakePlane({ failQuery: true });
    const r = await copyRecords(plane, { ...VAULT, cursor: 7, lastsha256: "x" }, [row(8)]);
    expect(r).toEqual({ sealed: [], copied: 0, cursor: 7, lastSha256: "x", error: "tenant_db_index_failed" });
  });
});

describe("parsePeriod", () => {
  it("is inclusive of the end day", () => {
    expect(parsePeriod("2026-12-01", "2026-12-31")).toEqual({ fromTs: "2026-12-01T00:00:00.000Z", toTs: "2027-01-01T00:00:00.000Z" });
    expect(parsePeriod("2026-12-02", "2026-12-01")).toBeNull();
    expect(parsePeriod("x", "2026-12-01")).toBeNull();
  });
});
