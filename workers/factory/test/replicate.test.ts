import { describe, expect, it } from "vitest";
import type { Plane, Sealed } from "../src/factory";
import { REPLICATION_CHUNK, payload, replicate } from "../src/replicate";

const cfg = { url: "https://repl.example/", token: "t", coreDbId: "core" };
const sealed = (n: number): Sealed[] =>
  Array.from({ length: n }, (_, i) => ({
    row: { id: `rec-${i}`, seq: i + 1, ts: "2026-12-05T00:00:00.000Z", kind: "decision", subjecttype: "s", subjectid: "x", phase: null, outcome: null, body: '{"a":1}' },
    key: `rtfct/acme/2026-12/${i}.json`,
    sha256: "ab",
  }));

function mockPlane() {
  const queries: { db: string; sql: string; params: (string | null)[] }[] = [];
  const plane = { query: async (db: string, sql: string, params: (string | null)[]) => (queries.push({ db, sql, params }), true) } as unknown as Plane;
  return { plane, queries };
}

describe("replicate", () => {
  it("builds the replication payload from a sealed record", () => {
    const p = payload("acme", "rtfct-vault-civitas-cust-acme-001", sealed(1)[0]!);
    expect(p).toMatchObject({ record_id: "rec-0", customer_id: "acme", artifact_type: "decision", epoch_timestamp: 1796428800 });
    expect(p.vault_anchor).toBe("rtfct-vault-civitas-cust-acme-001/rtfct/acme/2026-12/0.json");
    expect(p.data).toEqual({ seq: 1, sha256: "ab", body: { a: 1 } });
  });

  it("posts in chunks with the bearer token and logs nothing on success", async () => {
    const { plane, queries } = mockPlane();
    const calls: RequestInit[] = [];
    const f = (async (_u: string, init: RequestInit) => (calls.push(init), new Response("{}", { status: 200 }))) as unknown as typeof fetch;
    const r = await replicate(cfg, plane, "acme", "b", sealed(REPLICATION_CHUNK + 1), f);
    expect(r).toEqual({ sent: REPLICATION_CHUNK + 1, failed: 0 });
    expect(calls).toHaveLength(2);
    expect((calls[0]!.headers as Record<string, string>).authorization).toBe("Bearer t");
    expect(queries).toHaveLength(0);
  });

  it("records a failed hand-off in replication_status", async () => {
    const { plane, queries } = mockPlane();
    const f = (async () => new Response("no", { status: 502 })) as unknown as typeof fetch;
    const r = await replicate(cfg, plane, "acme", "b", sealed(3), f);
    expect(r).toEqual({ sent: 0, failed: 3 });
    expect(queries).toHaveLength(1);
    expect(queries[0]!.db).toBe("core");
    expect(queries[0]!.sql).toContain("INSERT INTO replication_status");
    expect(queries[0]!.params.filter((x) => x === "replication_post_failed:502")).toHaveLength(3);
  });

  it("treats a thrown fetch as a failure, not a crash", async () => {
    const { plane, queries } = mockPlane();
    const f = (async () => { throw new Error("down"); }) as unknown as typeof fetch;
    expect(await replicate(cfg, plane, "acme", "b", sealed(1), f)).toEqual({ sent: 0, failed: 1 });
    expect(queries[0]!.params).toContain("replication_post_failed:down");
  });
});
