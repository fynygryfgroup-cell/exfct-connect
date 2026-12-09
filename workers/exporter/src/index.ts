import { LEDGER_COLUMNS, REPORT_TYPES, buildReport, parsePeriod, projectRecord, type LedgerRow, type ReportType } from "./export";

export interface Env {
  LEDGER: D1Database;
  EXPORT_KEY?: string;
  /** The client portal's own key, so it can be rotated without touching Connect's. */
  PORTAL_EXPORT_KEY?: string;
  MAX_ROWS?: string;
}

const TENANT = /^[a-z0-9][a-z0-9-]{0,63}$/;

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

async function tenantExists(env: Env, tenant: string): Promise<boolean> {
  return (await env.LEDGER.prepare("SELECT 1 FROM tenant WHERE id = ?").bind(tenant).first()) !== null;
}

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    if (!env.EXPORT_KEY) return json({ error: "exporter_not_configured" }, 503);
    if (!(await authorized(req, env.EXPORT_KEY)) && !(await authorized(req, env.PORTAL_EXPORT_KEY))) return json({ error: "unauthorized" }, 401);
    const url = new URL(req.url);

    if (url.pathname === "/v1/export/records" && req.method === "GET") {
      const tenant = url.searchParams.get("tenant") ?? "";
      if (!TENANT.test(tenant)) return json({ error: "invalid_tenant" }, 400);
      if (!(await tenantExists(env, tenant))) return json({ error: "unknown_tenant" }, 404);
      const limit = Math.min(Math.max(Number(url.searchParams.get("limit") ?? "1") || 1, 1), 50);
      const { results } = await env.LEDGER.prepare(`SELECT ${LEDGER_COLUMNS} FROM artifact WHERE tenant = ? ORDER BY seq DESC LIMIT ?`)
        .bind(tenant, limit)
        .all<LedgerRow>();
      return json({ records: results.map(projectRecord) });
    }

    if (url.pathname === "/v1/export/reports" && req.method === "POST") {
      const body = (await req.json().catch(() => null)) as { tenant?: unknown; type?: unknown; from?: unknown; to?: unknown } | null;
      const tenant = typeof body?.tenant === "string" ? body.tenant : "";
      if (!TENANT.test(tenant)) return json({ error: "invalid_tenant" }, 400);
      if (!REPORT_TYPES.includes(body?.type as ReportType)) return json({ error: "invalid_report_type" }, 400);
      const period = parsePeriod(body?.from, body?.to);
      if (!period) return json({ error: "invalid_period" }, 400);
      if (!(await tenantExists(env, tenant))) return json({ error: "unknown_tenant" }, 404);
      const max = Math.max(Number(env.MAX_ROWS ?? "10000") || 10000, 1);
      const { results } = await env.LEDGER.prepare(
        `SELECT ${LEDGER_COLUMNS} FROM artifact WHERE tenant = ? AND ts >= ? AND ts < ? ORDER BY seq ASC LIMIT ?`,
      )
        .bind(tenant, period.fromTs, period.toTs, max + 1)
        .all<LedgerRow>();
      const truncated = results.length > max;
      const rows = truncated ? results.slice(0, max) : results;
      return json(buildReport({ type: body?.type as ReportType, tenant, period, rows, truncated, now: new Date() }));
    }

    return json({ error: "not_found" }, 404);
  },
};
