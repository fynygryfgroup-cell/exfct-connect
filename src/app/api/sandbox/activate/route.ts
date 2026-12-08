import { NextResponse } from "next/server";
import { interceptorBaseUrl } from "@/lib/interceptor-tenant";
import { recordFunnelEvent } from "@/lib/funnel";
import { activateSandbox, SANDBOX } from "@/lib/sandbox";

export const runtime = "edge";

const NO_STORE = { "cache-control": "no-store" };

export async function POST(request: Request): Promise<Response> {
  const token = String(((await request.json().catch(() => ({}))) as { token?: unknown }).token ?? "").trim();
  if (!/^[0-9a-f]{64}$/.test(token)) return NextResponse.json({ error: "invalid_link" }, { status: 400, headers: NO_STORE });
  const a = await activateSandbox(token);
  if (!a.ok) return NextResponse.json({ error: a.error }, { status: a.error === "issue_failed_retry" ? 502 : a.error === "domain_used" ? 409 : 410, headers: NO_STORE });
  await recordFunnelEvent({ dealId: null, kind: "sandbox_activated", company: a.company, contactEmail: a.email, detail: { tenantId: a.tenantId } });
  return NextResponse.json(
    {
      tenantId: a.tenantId,
      key: a.key,
      baseUrl: interceptorBaseUrl(),
      expiresAt: a.expiresAt,
      graceEndsAt: a.graceEndsAt,
      limits: { requests: SANDBOX.includedRequests, tokens: SANDBOX.includedTokens, agents: SANDBOX.maxAgents, registryChecks: SANDBOX.includedRegistryChecks },
    },
    { headers: NO_STORE },
  );
}
