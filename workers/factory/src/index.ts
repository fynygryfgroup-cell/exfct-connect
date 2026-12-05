import { cloudflarePlane } from "./cf";
import { replicate, type ReplicationConfig } from "./replicate";
import { BUCKET, HOLD_REF, TENANT, TENANT_DB, copyRecords, lockRules, parsePeriod, type ArtifactRow, type Plane, type Vault } from "./factory";

export interface Env {
  LEDGER: D1Database;
  STATE: D1Database;
  FACTORY_KEY?: string;
  CF_API_TOKEN?: string;
  CF_ACCOUNT_ID: string;
  BATCH?: string;
  /** rtfct-replication Worker; unset = no off-account replication. */
  REPLICATION_URL?: string;
  REPLICATION_AUTH_TOKEN?: string;
  /** rtfct-core D1 (CIVITAS LLC), where failed hand-offs are logged. */
  CORE_DB_ID?: string;
}

function replication(env: Env): ReplicationConfig | null {
  return env.REPLICATION_URL && env.REPLICATION_AUTH_TOKEN && env.CORE_DB_ID
    ? { url: env.REPLICATION_URL, token: env.REPLICATION_AUTH_TOKEN, coreDbId: env.CORE_DB_ID }
    : null;
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json", "cache-control": "no-store" },
  });
}

async function authorized(req: Request, key: string | undefined): Promise<boolean> {
  const got = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? "";
  if (!key || !got) return false;
  const enc = new TextEncoder();
  const [a, b] = await Promise.all([crypto.subtle.digest("SHA-256", enc.encode(got)), crypto.subtle.digest("SHA-256", enc.encode(key))]);
  const x = new Uint8Array(a);
  const y = new Uint8Array(b);
  let diff = 0;
  for (let i = 0; i < x.length; i++) diff |= (x[i] ?? 0) ^ (y[i] ?? 0);
  return diff === 0;
}

const now = () => new Date().toISOString();

async function vaultOf(env: Env, tenant: string): Promise<Vault | null> {
  return env.STATE.prepare("SELECT tenant, bucket, tenantdb, tenantdbid, retentiondays, cursor, lastsha256, copied FROM vault WHERE tenant = ?")
    .bind(tenant)
    .first<Vault>();
}

async function holds(env: Env, tenant: string): Promise<{ ref: string; reason: string; setby: string; setat: string }[]> {
  const { results } = await env.STATE.prepare("SELECT ref, reason, setby, setat FROM hold WHERE tenant = ? ORDER BY setat")
    .bind(tenant)
    .all<{ ref: string; reason: string; setby: string; setat: string }>();
  return results;
}

async function applyLock(env: Env, plane: Plane, v: Pick<Vault, "tenant" | "bucket" | "retentiondays">): Promise<boolean> {
  return plane.setLock(v.bucket, lockRules(v.retentiondays, (await holds(env, v.tenant)).length > 0));
}

/** One pass over every registered tenant, oldest cursor first, within the batch budget. */
export async function run(
  env: Env,
  plane: Plane,
  defer: (p: Promise<unknown>) => void = () => {},
): Promise<{ tenant: string; copied: number; error: string | null }[]> {
  const repl = replication(env);
  let budget = Math.max(Number(env.BATCH ?? "200") || 200, 1);
  const { results: vaults } = await env.STATE.prepare(
    "SELECT tenant, bucket, tenantdb, tenantdbid, retentiondays, cursor, lastsha256, copied FROM vault ORDER BY lastrun ASC",
  ).all<Vault>();
  const out: { tenant: string; copied: number; error: string | null }[] = [];
  for (const v of vaults) {
    if (budget <= 0) break;
    const { results: rows } = await env.LEDGER.prepare(
      "SELECT id, seq, ts, kind, subjecttype, subjectid, phase, outcome, body FROM artifact WHERE tenant = ? AND seq > ? ORDER BY seq ASC LIMIT ?",
    )
      .bind(v.tenant, v.cursor, budget)
      .all<ArtifactRow>();
    const r = rows.length ? await copyRecords(plane, v, rows) : { copied: 0, cursor: v.cursor, lastSha256: v.lastsha256, error: null, sealed: [] };
    // fire-and-forget: the primary copy is done; replication runs after the cursor moves
    if (repl && r.sealed.length) {
      defer(
        replicate(repl, plane, v.tenant, v.bucket, r.sealed).then((x) => {
          if (x.failed) console.error("factory replication", v.tenant, `${x.failed} not handed off`);
        }),
      );
    }
    budget -= Math.max(rows.length, 1);
    await env.STATE.prepare("UPDATE vault SET cursor = ?, lastsha256 = ?, copied = copied + ?, lastrun = ?, lasterror = ? WHERE tenant = ?")
      .bind(r.cursor, r.lastSha256, r.copied, now(), r.error, v.tenant)
      .run();
    out.push({ tenant: v.tenant, copied: r.copied, error: r.error });
  }
  return out;
}

export async function handle(req: Request, env: Env, plane: Plane): Promise<Response> {
  const url = new URL(req.url);
  const m = url.pathname.match(/^\/v1\/factory\/tenants\/([a-z0-9-]+)(\/usage|\/holds(?:\/([^/]+))?)?$/);
  if (!m) return json({ error: "not_found" }, 404);
  const tenant = m[1]!;
  if (!TENANT.test(tenant)) return json({ error: "invalid_tenant" }, 400);
  if ((await env.LEDGER.prepare("SELECT 1 FROM tenant WHERE id = ?").bind(tenant).first()) === null) return json({ error: "unknown_tenant" }, 404);

  if (!m[2] && req.method === "PUT") {
    const b = (await req.json().catch(() => null)) as { bucket?: unknown; tenantDb?: unknown; retentionDays?: unknown } | null;
    const bucket = typeof b?.bucket === "string" ? b.bucket : "";
    const tenantDb = typeof b?.tenantDb === "string" ? b.tenantDb : "";
    if (!BUCKET.test(bucket)) return json({ error: "invalid_bucket" }, 400);
    if (!TENANT_DB.test(tenantDb)) return json({ error: "invalid_tenant_db" }, 400);
    const retentionDays = lockRules(Number(b?.retentionDays) || 0, false)[0]!.condition;
    const days = "maxAgeSeconds" in retentionDays ? retentionDays.maxAgeSeconds / 86400 : 0;
    const existing = await vaultOf(env, tenant);
    if (existing && existing.bucket !== bucket) return json({ error: "vault_already_bound" }, 409);
    const dbId = await plane.dbIdByName(tenantDb);
    if (!dbId) return json({ error: "tenant_db_not_found" }, 404);
    if (!(await applyLock(env, plane, { tenant, bucket, retentiondays: days }))) return json({ error: "bucket_lock_failed" }, 502);
    await env.STATE.prepare(
      `INSERT INTO vault (tenant, bucket, tenantdb, tenantdbid, retentiondays, created) VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT(tenant) DO UPDATE SET tenantdb = excluded.tenantdb, tenantdbid = excluded.tenantdbid,
         retentiondays = MAX(vault.retentiondays, excluded.retentiondays)`,
    )
      .bind(tenant, bucket, tenantDb, dbId, days, now())
      .run();
    return json({ tenant, bucket, tenantDb, retentionDays: Math.max(days, existing?.retentiondays ?? 0) });
  }

  const vault = await vaultOf(env, tenant);
  if (!vault) return json({ error: "no_vault" }, 409);

  if (!m[2] && req.method === "GET") {
    const row = await env.STATE.prepare("SELECT copied, lastrun, lasterror FROM vault WHERE tenant = ?").bind(tenant).first();
    return json({ tenant, bucket: vault.bucket, retentionDays: vault.retentiondays, ...row, holds: await holds(env, tenant) });
  }

  if (m[2] === "/usage" && req.method === "GET") {
    const period = parsePeriod(url.searchParams.get("from"), url.searchParams.get("to"));
    if (!period) return json({ error: "invalid_period" }, 400);
    const row = await env.LEDGER.prepare(
      `SELECT COUNT(*) AS records,
         COALESCE(SUM(json_extract(body, '$.usage.prompt')), 0) AS prompt,
         COALESCE(SUM(json_extract(body, '$.usage.completion')), 0) AS completion
       FROM artifact WHERE tenant = ? AND kind = 'decision' AND ts >= ? AND ts < ?`,
    )
      .bind(tenant, period.fromTs, period.toTs)
      .first<{ records: number; prompt: number; completion: number }>();
    return json({ tenant, from: period.fromTs, to: period.toTs, records: row?.records ?? 0, tokens: { prompt: row?.prompt ?? 0, completion: row?.completion ?? 0 } });
  }

  if (m[2] === "/holds" && req.method === "POST") {
    const b = (await req.json().catch(() => null)) as { ref?: unknown; reason?: unknown; by?: unknown } | null;
    const ref = typeof b?.ref === "string" ? b.ref : "";
    const reason = typeof b?.reason === "string" ? b.reason.trim().slice(0, 500) : "";
    const by = typeof b?.by === "string" ? b.by.trim().slice(0, 200) : "";
    if (!HOLD_REF.test(ref) || !reason || !by) return json({ error: "validation_failed" }, 400);
    await env.STATE.prepare("INSERT OR IGNORE INTO hold (tenant, ref, reason, setby, setat) VALUES (?, ?, ?, ?, ?)").bind(tenant, ref, reason, by, now()).run();
    if (!(await applyLock(env, plane, vault))) {
      await env.STATE.prepare("DELETE FROM hold WHERE tenant = ? AND ref = ?").bind(tenant, ref).run();
      return json({ error: "bucket_lock_failed" }, 502);
    }
    return json({ tenant, held: true, holds: await holds(env, tenant) });
  }

  if (m[2]?.startsWith("/holds/") && req.method === "DELETE") {
    const ref = decodeURIComponent(m[3] ?? "");
    const prior = await env.STATE.prepare("SELECT ref, reason, setby, setat FROM hold WHERE tenant = ? AND ref = ?").bind(tenant, ref).first<{ ref: string; reason: string; setby: string; setat: string }>();
    if (!prior) return json({ tenant, held: (await holds(env, tenant)).length > 0 });
    await env.STATE.prepare("DELETE FROM hold WHERE tenant = ? AND ref = ?").bind(tenant, ref).run();
    if (!(await applyLock(env, plane, vault))) {
      await env.STATE.prepare("INSERT OR IGNORE INTO hold (tenant, ref, reason, setby, setat) VALUES (?, ?, ?, ?, ?)").bind(tenant, prior.ref, prior.reason, prior.setby, prior.setat).run();
      return json({ error: "bucket_lock_failed" }, 502);
    }
    const left = await holds(env, tenant);
    return json({ tenant, held: left.length > 0, holds: left });
  }

  return json({ error: "not_found" }, 404);
}

function plane(env: Env): Plane | null {
  return env.CF_API_TOKEN ? cloudflarePlane(env.CF_ACCOUNT_ID, env.CF_API_TOKEN) : null;
}

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    if (!env.FACTORY_KEY) return json({ error: "factory_not_configured" }, 503);
    if (!(await authorized(req, env.FACTORY_KEY))) return json({ error: "unauthorized" }, 401);
    const p = plane(env);
    if (!p) return json({ error: "factory_not_configured" }, 503);
    return handle(req, env, p);
  },
  async scheduled(_e: ScheduledController, env: Env, ctx: ExecutionContext): Promise<void> {
    const p = plane(env);
    if (p) ctx.waitUntil(run(env, p, (q) => ctx.waitUntil(q)).then((r) => r.filter((x) => x.error).forEach((x) => console.error("factory copy", x.tenant, x.error))));
  },
};
