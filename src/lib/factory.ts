/**
 * Server-side client for the rtfct-factory worker (workers/factory): binds a tenant to
 * its VLT bucket and tenant D1 so sealed records are copied there under the retention
 * lock. The service key stays on the server.
 */

type Config = { url: string; key: string };

function config(): Config | null {
  const url = process.env.RTFCT_FACTORY_URL?.trim().replace(/\/+$/, "");
  const key = process.env.RTFCT_FACTORY_KEY?.trim();
  return url && key ? { url, key } : null;
}

export type FactoryResult = { ok: true } | { ok: false; error: string };

export async function registerVault(tenant: string, bucket: string, tenantDb: string, retentionDays: number): Promise<FactoryResult> {
  const cfg = config();
  if (!cfg) return { ok: false, error: "factory_not_configured" };
  try {
    const res = await fetch(`${cfg.url}/v1/factory/tenants/${encodeURIComponent(tenant)}`, {
      method: "PUT",
      headers: { authorization: `Bearer ${cfg.key}`, "content-type": "application/json" },
      body: JSON.stringify({ bucket, tenantDb, retentionDays }),
    });
    const body = (await res.json().catch(() => null)) as { error?: string } | null;
    return res.ok ? { ok: true } : { ok: false, error: `factory:${body?.error ?? res.status}` };
  } catch (err) {
    return { ok: false, error: `factory:${err instanceof Error ? err.message : "network"}` };
  }
}
