/**
 * Sovereign RTFCT provisioner ("ATLAS1"), deployed to the CIVITAS LLC
 * Cloudflare account. Connect's `/api/provision` POSTs an HMAC-signed payload
 * here after MSA execution; this worker stands up the tenant's isolated R2
 * vault bucket and records it in the `rtfct-core` control-plane D1.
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
  /** CIVITAS LLC scoped API token, used only to create R2 buckets. */
  CF_API_TOKEN: string;
  /** CIVITAS LLC account id. */
  CF_ACCOUNT_ID: string;
  /** Parent segment of the vault bucket name. Defaults to "civitas". */
  VAULT_PARENT?: string;
  /** Default jurisdiction when the payload carries none. Defaults to "US". */
  DEFAULT_JURISDICTION?: string;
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
  });
  if (!parsed.ok) return json({ error: parsed.error }, 400);
  const t = parsed.value;

  const bucket = await ensureBucket(env, t.vaultBucket);
  if (!bucket.ok) return json({ error: "bucket_provision_failed", detail: bucket.error }, 502);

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
