import { NextResponse } from "next/server";
import { claimTokenHash, interceptorBaseUrl, issueTenantKey } from "@/lib/interceptor-tenant";
import { recordFunnelEvent } from "@/lib/funnel";
import { portalBaseUrl, portalSignupUrl } from "@/lib/onboarding-advance";
import { getDeal, reopenAccessClaim, spendAccessClaim } from "@/lib/onboarding-store";

export const runtime = "edge";

const NO_STORE = { "cache-control": "no-store" };

export async function POST(request: Request): Promise<Response> {
  let token = "";
  try {
    token = String(((await request.json()) as { token?: unknown }).token ?? "").trim();
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400, headers: NO_STORE });
  }
  if (!/^[0-9a-f]{64}$/.test(token)) return NextResponse.json({ error: "invalid_link" }, { status: 400, headers: NO_STORE });

  const hash = await claimTokenHash(token);
  const claim = await spendAccessClaim(hash);
  if (!claim) return NextResponse.json({ error: "link_used_or_expired" }, { status: 410, headers: NO_STORE });

  const issued = await issueTenantKey(claim.tenantId);
  if (!issued.ok) {
    await reopenAccessClaim(hash);
    await recordFunnelEvent({ dealId: claim.dealId, kind: "access_claim_failed", detail: { error: issued.error } });
    return NextResponse.json({ error: "issue_failed_retry" }, { status: 502, headers: NO_STORE });
  }
  await recordFunnelEvent({ dealId: claim.dealId, kind: "access_claimed", detail: { tenantId: claim.tenantId } });
  const deal = await getDeal(claim.dealId);
  const portalUrl = deal ? await portalSignupUrl(deal) : `${portalBaseUrl()}/account/login`;
  return NextResponse.json(
    { tenantId: claim.tenantId, key: issued.key, baseUrl: interceptorBaseUrl(), mode: "AUDIT", tribunal: claim.tribunal, portalUrl },
    { headers: NO_STORE },
  );
}
