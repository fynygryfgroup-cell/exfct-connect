/**
 * Record factory core. Each run copies newly sealed records for one tenant from the
 * Interceptor ledger into that client's VLT bucket and tenant D1, in sequence order,
 * and only advances the cursor past records that are stored in both.
 */

export const RETENTION_FLOOR_DAYS = 1095;
export const TENANT = /^[a-z0-9][a-z0-9-]{2,39}$/;
export const BUCKET = /^rtfct-vault-[a-z0-9-]{1,51}$/;
export const TENANT_DB = /^rtfct-tnt-[a-z0-9-]{1,54}$/;
export const HOLD_REF = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;

export type ArtifactRow = {
  id: string;
  seq: number;
  ts: string;
  kind: string;
  subjecttype: string;
  subjectid: string;
  phase: string | null;
  outcome: string | null;
  body: string;
};

export type Vault = {
  tenant: string;
  bucket: string;
  tenantdb: string;
  tenantdbid: string;
  retentiondays: number;
  cursor: number;
  lastsha256: string | null;
  copied: number;
};

export type LockRule = {
  id: string;
  enabled: true;
  prefix: string;
  condition: { type: "Age"; maxAgeSeconds: number } | { type: "Indefinite" };
};

/** Bucket lock rules: the retention floor always, plus a no-expiry rule while any hold is open. */
export function lockRules(retentionDays: number, held: boolean): LockRule[] {
  const days = Math.max(RETENTION_FLOOR_DAYS, Math.floor(retentionDays) || 0);
  const rules: LockRule[] = [
    { id: "compliance-retention", enabled: true, prefix: "", condition: { type: "Age", maxAgeSeconds: days * 86400 } },
  ];
  if (held) rules.push({ id: "litigation-hold", enabled: true, prefix: "", condition: { type: "Indefinite" } });
  return rules;
}

/** Same layout as the Interceptor's own VLT sink. */
export function objectKey(r: Pick<ArtifactRow, "id" | "seq" | "ts">, tenant: string): string {
  return `rtfct/${tenant}/${r.ts.slice(0, 7)}/${String(r.seq).padStart(12, "0")}-${r.id}.json`;
}

export async function sha256Hex(bytes: Uint8Array<ArrayBuffer>): Promise<string> {
  const d = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(d), (b) => b.toString(16).padStart(2, "0")).join("");
}

export type IndexRow = {
  recordId: string;
  createdAt: string;
  subjectType: string;
  subjectId: string;
  phase: string | null;
  decision: string | null;
  sha256: string;
  prevSha256: string | null;
  r2Key: string;
};

const INDEX_COLUMNS = 9;
/** D1 allows 100 bound parameters per statement. */
export const INDEX_CHUNK = Math.floor(100 / INDEX_COLUMNS);

/** Multi-row upsert into the tenant D1 `records` table (schema from the provisioner). */
export function indexStatements(rows: IndexRow[]): { sql: string; params: (string | null)[] }[] {
  const out: { sql: string; params: (string | null)[] }[] = [];
  for (let i = 0; i < rows.length; i += INDEX_CHUNK) {
    const chunk = rows.slice(i, i + INDEX_CHUNK);
    out.push({
      sql:
        "INSERT OR IGNORE INTO records (record_id, created_at, subject_type, subject_id, phase, decision, sha256, prev_sha256, r2_key) VALUES " +
        chunk.map(() => "(?, ?, ?, ?, ?, ?, ?, ?, ?)").join(", "),
      params: chunk.flatMap((r) => [r.recordId, r.createdAt, r.subjectType, r.subjectId, r.phase, r.decision, r.sha256, r.prevSha256, r.r2Key]),
    });
  }
  return out;
}

/** Cloudflare API operations the factory needs on the CIVITAS LLC account. */
export interface Plane {
  putObject(bucket: string, key: string, bytes: Uint8Array<ArrayBuffer>): Promise<boolean>;
  /** SHA-256 of an existing object, or null if it is absent. */
  objectSha256(bucket: string, key: string): Promise<string | null>;
  query(dbId: string, sql: string, params: (string | null)[]): Promise<boolean>;
  setLock(bucket: string, rules: LockRule[]): Promise<boolean>;
  dbIdByName(name: string): Promise<string | null>;
}

/** A record now stored in the client's VLT and indexed in its tenant D1. */
export type Sealed = { row: ArtifactRow; key: string; sha256: string };

export type CopyResult = { copied: number; cursor: number; lastSha256: string | null; error: string | null; sealed: Sealed[] };

/**
 * Copies `rows` (ascending seq, all > vault.cursor) into the VLT, then indexes them.
 * A locked bucket refuses overwrites, so an object already present with the same
 * bytes counts as stored; this makes a retry after a partial run safe.
 */
export async function copyRecords(plane: Plane, vault: Vault, rows: ArtifactRow[]): Promise<CopyResult> {
  const stored: IndexRow[] = [];
  let prev = vault.lastsha256;
  let error: string | null = null;
  const enc = new TextEncoder();
  for (const r of rows) {
    const key = objectKey(r, vault.tenant);
    const bytes = enc.encode(r.body);
    const sha = await sha256Hex(bytes);
    if (!(await plane.putObject(vault.bucket, key, bytes)) && (await plane.objectSha256(vault.bucket, key)) !== sha) {
      error = `r2_put_failed:${r.seq}`;
      break;
    }
    stored.push({ recordId: r.id, createdAt: r.ts, subjectType: r.subjecttype, subjectId: r.subjectid, phase: r.phase, decision: r.outcome, sha256: sha, prevSha256: prev, r2Key: key });
    prev = sha;
  }
  let indexed = 0;
  for (const s of indexStatements(stored)) {
    if (!(await plane.query(vault.tenantdbid, s.sql, s.params))) {
      error = error ?? "tenant_db_index_failed";
      break;
    }
    indexed += s.params.length / INDEX_COLUMNS;
  }
  const done = stored.slice(0, indexed);
  const last = done.at(-1);
  return {
    sealed: done.map((d, i) => ({ row: rows[i]!, key: d.r2Key, sha256: d.sha256 })),
    copied: done.length,
    cursor: last ? rows[done.length - 1]!.seq : vault.cursor,
    lastSha256: last ? last.sha256 : vault.lastsha256,
    error,
  };
}

export type Period = { fromTs: string; toTs: string };
const DAY = /^\d{4}-\d{2}-\d{2}$/;

/** Inclusive calendar days, UTC. */
export function parsePeriod(from: unknown, to: unknown): Period | null {
  if (typeof from !== "string" || typeof to !== "string" || !DAY.test(from) || !DAY.test(to) || to < from) return null;
  const end = new Date(`${to}T00:00:00.000Z`);
  if (Number.isNaN(end.getTime()) || Number.isNaN(new Date(`${from}T00:00:00.000Z`).getTime())) return null;
  end.setUTCDate(end.getUTCDate() + 1);
  return { fromTs: `${from}T00:00:00.000Z`, toTs: end.toISOString() };
}
