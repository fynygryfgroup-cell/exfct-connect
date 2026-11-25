/**
 * Server-side client for the rtfct-exporter worker (workers/exporter). It is
 * the only path from the Interceptor ledger to a client: it returns
 * result-only projections, never record bodies or chain internals. The service
 * key stays on the server.
 */

export const REPORT_TYPES = ["record-ledger", "clearance-decisions", "chain-of-custody", "full-export"] as const;
export type ReportType = (typeof REPORT_TYPES)[number];

type Config = { url: string; key: string };

function config(): Config | null {
  const url = process.env.RTFCT_EXPORTER_URL?.trim().replace(/\/+$/, "");
  const key = process.env.RTFCT_EXPORTER_KEY?.trim();
  return url && key ? { url, key } : null;
}

export type ExporterResult<T> = { ok: true; body: T } | { ok: false; status: number; error: string };

async function call<T>(path: string, init: RequestInit = {}): Promise<ExporterResult<T>> {
  const cfg = config();
  if (!cfg) return { ok: false, status: 503, error: "exporter_not_configured" };
  try {
    const res = await fetch(`${cfg.url}${path}`, {
      ...init,
      headers: { ...init.headers, authorization: `Bearer ${cfg.key}`, "content-type": "application/json" },
    });
    const text = await res.text();
    if (!res.ok) {
      const error = (() => {
        try {
          return String((JSON.parse(text) as { error?: unknown }).error ?? "");
        } catch {
          return "";
        }
      })();
      return { ok: false, status: 502, error: `exporter:${error || res.status}` };
    }
    return { ok: true, body: JSON.parse(text) as T };
  } catch {
    return { ok: false, status: 502, error: "exporter_unreachable" };
  }
}

export type ClientRecord = { recordId: string; sealedAt: string; kind: string; outcome: string | null };

export function latestRecords(tenant: string, limit = 1): Promise<ExporterResult<{ records: ClientRecord[] }>> {
  return call(`/v1/export/records?tenant=${encodeURIComponent(tenant)}&limit=${limit}`);
}

export type ExportReport = { schema: string; report: ReportType; recordCount: number; truncated: boolean };

/** Returns the report as raw text too, so the exact delivered bytes are what get hashed and sealed. */
export async function generateReport(
  tenant: string,
  type: ReportType,
  from: string,
  to: string,
): Promise<ExporterResult<{ report: ExportReport; text: string }>> {
  const res = await call<ExportReport>("/v1/export/reports", { method: "POST", body: JSON.stringify({ tenant, type, from, to }) });
  return res.ok ? { ok: true, body: { report: res.body, text: JSON.stringify(res.body, null, 2) } } : res;
}
