/**
 * Sovereign RTFCT provisioner ("ATLAS1"), deployed to the CIVITAS LLC
 * Cloudflare account. Connect POSTs an HMAC-signed payload here once the
 * agreement is executed and payment captured; this worker stands up the
 * tenant's isolated D1 (`rtfct-tnt-*`) and WORM R2 vault bucket
 * (`rtfct-vault-*`, bucket lock >= CONNECT_COMPLIANCE_RETENTION_DAYS) and
 * records them in the `rtfct-core` control-plane D1.
 *
 * No Abacus, no third party — the tenant is created inside the sovereign
 * account using the account's own API token.
 */
import {
  billingPeriod,
  parseProvisionPayload,
  vaultAnchorSeed,
  verifySignature,
} from "./provision";

export interface Env {
  /** rtfct-core control-plane database (see wrangler.toml binding). */
  DB: D1Database;
  /** Shared secret; must equal Connect's ATLAS1_PROVISION_WEBHOOK_SECRET. */
  PROVISION_HMAC_SECRET: string;
  /** CIVITAS LLC scoped API token: R2 bucket create + lock, D1 create + query. */
  CF_API_TOKEN: string;
  /** CIVITAS LLC account id. */
  CF_ACCOUNT_ID: string;
  /** Parent segment of the vault bucket name. Defaults to "civitas". */
  VAULT_PARENT?: string;
  /** Default jurisdiction when the payload carries none. Defaults to "US". */
  DEFAULT_JURISDICTION?: string;
  /** WORM retention floor in days; defaults to 1095. */
  CONNECT_COMPLIANCE_RETENTION_DAYS?: string;
}

const CF_API = "https://api.cloudflare.com/client/v4";

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

/**
 * Create an R2 bucket via the account API. Idempotent: an already-existing
 * bucket (error 10004) is treated as success so re-dispatched provisions are
 * safe.
 */
async function ensureBucket(env: Env, name: string): Promise<{ ok: true } | { ok: false; error: string }> {
  const res = await fetch(`${CF_API}/accounts/${env.CF_ACCOUNT_ID}/r2/buckets`, {
    method: "POST",
    headers: {
      authorization: `Bearer ${env.CF_API_TOKEN}`,
      "content-type": "application/json",
    },
    body: JSON.stringify({ name }),
  });
  if (res.ok) return { ok: true };
  const detail = (await res.json().catch(() => null)) as
    | { errors?: Array<{ code?: number; message?: string }> }
    | null;
  const errors = detail?.errors ?? [];
  if (errors.some((e) => e.code === 10004)) return { ok: true }; // already exists
  return { ok: false, error: errors.map((e) => `${e.code}:${e.message}`).join(",") || `http_${res.status}` };
}

type Step<T = true> = { ok: true; value: T } | { ok: false; error: string };

async function cfErrors(res: Response): Promise<string> {
  const detail = (await res.json().catch(() => null)) as { errors?: Array<{ code?: number; message?: string }> } | null;
  return (detail?.errors ?? []).map((e) => `${e.code}:${e.message}`).join(",") || `http_${res.status}`;
}

/** WORM lock: objects under every prefix cannot be deleted or overwritten before `days`. */
async function ensureBucketLock(env: Env, bucket: string, days: number): Promise<Step> {
  const res = await fetch(`${CF_API}/accounts/${env.CF_ACCOUNT_ID}/r2/buckets/${bucket}/lock`, {
    method: "PUT",
    headers: { authorization: `Bearer ${env.CF_API_TOKEN}`, "content-type": "application/json" },
    body: JSON.stringify({
      rules: [
        { id: "compliance-retention", enabled: true, prefix: "", condition: { type: "Age", maxAgeSeconds: days * 86400 } },
      ],
    }),
  });
  return res.ok ? { ok: true, value: true } : { ok: false, error: await cfErrors(res) };
}

/** Tenant ledger schema; IF NOT EXISTS keeps re-provisioning safe. */
const TENANT_SCHEMA = `
CREATE TABLE IF NOT EXISTS records (
  record_id TEXT PRIMARY KEY,
  created_at TEXT NOT NULL,
  subject_type TEXT,
  subject_id TEXT,
  phase TEXT,
  decision TEXT,
  sha256 TEXT NOT NULL,
  prev_sha256 TEXT,
  r2_key TEXT
);
CREATE INDEX IF NOT EXISTS records_created ON records(created_at);
CREATE TABLE IF NOT EXISTS tenant_meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);`;

/** Per-tenant D1: found by name or created, then bootstrapped. Returns its uuid. */
async function ensureTenantDb(env: Env, name: string, customerId: string, retentionDays: number): Promise<Step<string>> {
  const headers = { authorization: `Bearer ${env.CF_API_TOKEN}`, "content-type": "application/json" };
  const base = `${CF_API}/accounts/${env.CF_ACCOUNT_ID}/d1/database`;
  let uuid: string | undefined;
  const list = await fetch(`${base}?name=${encodeURIComponent(name)}`, { headers });
  if (!list.ok) return { ok: false, error: `d1_list:${await cfErrors(list)}` };
  uuid = ((await list.json()) as { result?: { name: string; uuid: string }[] }).result?.find((d) => d.name === name)?.uuid;
  if (!uuid) {
    const created = await fetch(base, { method: "POST", headers, body: JSON.stringify({ name }) });
    if (!created.ok) return { ok: false, error: `d1_create:${await cfErrors(created)}` };
    uuid = ((await created.json()) as { result?: { uuid?: string } }).result?.uuid;
    if (!uuid) return { ok: false, error: "d1_create:no_uuid" };
  }
  const meta = `INSERT INTO tenant_meta (key, value) VALUES ('customer_id', ?1), ('retention_days', ?2)
    ON CONFLICT(key) DO UPDATE SET value = excluded.value;`;
  for (const [sql, params] of [[TENANT_SCHEMA, []], [meta, [customerId, String(retentionDays)]]] as const) {
    const q = await fetch(`${base}/${uuid}/query`, { method: "POST", headers, body: JSON.stringify({ sql, params }) });
    if (!q.ok) return { ok: false, error: `d1_bootstrap:${await cfErrors(q)}` };
  }
  return { ok: true, value: uuid };
}

async function handleProvision(request: Request, env: Env): Promise<Response> {
  if (!env.PROVISION_HMAC_SECRET) return json({ error: "provisioner_misconfigured" }, 500);

  const rawBody = await request.text();
  const signed = await verifySignature(
    env.PROVISION_HMAC_SECRET,
    rawBody,
    request.headers.get("x-rtfct-signature"),
  );
  if (!signed) return json({ error: "invalid_signature" }, 401);

  let decoded: unknown;
  try {
    decoded = JSON.parse(rawBody);
  } catch {
    return json({ error: "invalid_json" }, 400);
  }

  const parsed = parseProvisionPayload(decoded, {
    vaultParent: env.VAULT_PARENT ?? "civitas",
    defaultJurisdiction: env.DEFAULT_JURISDICTION ?? "US",
    retentionFloorDays: Number(env.CONNECT_COMPLIANCE_RETENTION_DAYS) || undefined,
  });
  if (!parsed.ok) return json({ error: parsed.error }, 400);
  const t = parsed.value;

  const bucket = await ensureBucket(env, t.vaultBucket);
  if (!bucket.ok) return json({ error: "bucket_provision_failed", detail: bucket.error }, 502);
  const lock = await ensureBucketLock(env, t.vaultBucket, t.retentionDays);
  if (!lock.ok) return json({ error: "bucket_lock_failed", detail: lock.error }, 502);
  const tenantDb = await ensureTenantDb(env, t.tenantDbName, t.customerId, t.retentionDays);
  if (!tenantDb.ok) return json({ error: "tenant_db_provision_failed", detail: tenantDb.error }, 502);

  const now = Math.floor(Date.now() / 1000);
  const meterId = `meter-${t.customerId}-${billingPeriod()}`;

  // Idempotent: re-provisioning the same checkout must not error or duplicate.
  const batch = [
    env.DB.prepare(
      `INSERT INTO customers
         (customer_id, org_name, org_slug, tier, lago_customer_id, retention_class,
          jurisdiction, active_policy_id, created_at, vault_anchor_seed, vault_bucket)
       VALUES (?, ?, ?, ?, ?, ?, ?, NULL, ?, ?, ?)
       ON CONFLICT(customer_id) DO UPDATE SET
         org_name = excluded.org_name,
         tier = excluded.tier,
         retention_class = excluded.retention_class,
         vault_bucket = excluded.vault_bucket,
         lago_customer_id = COALESCE(excluded.lago_customer_id, customers.lago_customer_id)`,
    ).bind(
      t.customerId,
      t.orgName,
      t.orgSlug,
      t.coreTier,
      t.lagoCustomerId,
      t.retentionClass,
      t.jurisdiction,
      now,
      vaultAnchorSeed(),
      t.vaultBucket,
    ),
    env.DB.prepare(
      `INSERT INTO tenant_storage_meter
         (meter_id, customer_id, bucket_binding, prefix_path, bytes_stored,
          objects_count, recorded_at, billing_period)
       VALUES (?, ?, ?, ?, 0, 0, ?, ?)
       ON CONFLICT(meter_id) DO NOTHING`,
    ).bind(meterId, t.customerId, t.vaultBucket, `${t.orgSlug}/`, now, billingPeriod()),
  ];

  try {
    await env.DB.batch(batch);
  } catch (err) {
    return json(
      { error: "registry_write_failed", detail: err instanceof Error ? err.message : String(err) },
      502,
    );
  }

  return json({
    ok: true,
    provisioned: {
      checkout_id: t.checkoutId,
      customer_id: t.customerId,
      org_slug: t.orgSlug,
      tier: t.coreTier,
      retention_class: t.retentionClass,
      vault_bucket: t.vaultBucket,
      vault_lock_days: t.retentionDays,
      tenant_db: { name: t.tenantDbName, id: tenantDb.value },
    },
  });
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    if (request.method === "GET" && (url.pathname === "/health" || url.pathname === "/")) {
      return json({ ok: true, service: "rtfct-provisioner", entity: "CIVITAS_LLC" });
    }
    if (url.pathname === "/provision") {
      if (request.method !== "POST") return json({ error: "method_not_allowed" }, 405);
      return handleProvision(request, env);
    }
    return json({ error: "not_found" }, 404);
  },
};
