import { afterEach, describe, expect, it, vi } from "vitest";
import { generateReport, latestRecords } from "@/lib/exporter";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("exporter client", () => {
  it("fails closed when unconfigured", async () => {
    vi.stubEnv("RTFCT_EXPORTER_URL", "");
    vi.stubEnv("RTFCT_EXPORTER_KEY", "");
    expect(await latestRecords("acme-1")).toEqual({ ok: false, status: 503, error: "exporter_not_configured" });
  });

  it("sends the service key and returns the exact report text", async () => {
    vi.stubEnv("RTFCT_EXPORTER_URL", "https://exporter.test/");
    vi.stubEnv("RTFCT_EXPORTER_KEY", "k");
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ schema: "rtfct-export/1", report: "record-ledger", recordCount: 2, truncated: false })));
    vi.stubGlobal("fetch", fetchMock);
    const res = await generateReport("acme-1", "record-ledger", "2026-11-01", "2026-11-30");
    expect(res.ok && res.body.report.recordCount).toBe(2);
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://exporter.test/v1/export/reports");
    expect((init.headers as Record<string, string>).authorization).toBe("Bearer k");
  });

  it("maps upstream errors", async () => {
    vi.stubEnv("RTFCT_EXPORTER_URL", "https://exporter.test");
    vi.stubEnv("RTFCT_EXPORTER_KEY", "k");
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ error: "unknown_tenant" }), { status: 404 })));
    expect(await latestRecords("acme-1")).toEqual({ ok: false, status: 502, error: "exporter:unknown_tenant" });
  });
});
