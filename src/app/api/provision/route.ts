import { NextResponse } from "next/server";
import { hmacSha256Hex } from "@/lib/edge-crypto";
import { findMsaExecution, getRtfctConnectTier, recordConnectEvent, recordProvisionRequest, RTFCT_CONNECT_ENTITY } from "@/lib/rtfct-connect";

export const runtime = "edge";

type ProvisionBody = {
  checkoutId?: unknown;
  tierId?: unknown;
  domain?: unknown;
  logo?: unknown;
  policy?: unknown;
};

function isProvisionDomain(value: unknown): value is string {
  if (typeof value !== "string") return false;
  const domain = value.trim();
  return /^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?(\.[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?)+$/i.test(domain);
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

async function signPayload(secret: string, payload: string): Promise<string> {
  return hmacSha256Hex(secret, payload);
}

export async function POST(request: Request): Promise<Response> {
  let body: ProvisionBody;
  try {
    body = (await request.json()) as ProvisionBody;
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }

  const checkoutId = typeof body.checkoutId === "string" ? body.checkoutId.trim() : "";
  const tier = getRtfctConnectTier(body.tierId);
  if (!checkoutId || !tier || !isProvisionDomain(body.domain) || !isPlainObject(body.policy)) {
    return NextResponse.json({ error: "validation_failed" }, { status: 400 });
  }

  const msa = await findMsaExecution(checkoutId);
  if (!msa) return NextResponse.json({ error: "msa_required" }, { status: 409 });
  if (msa.tierId !== tier.id) return NextResponse.json({ error: "tier_mismatch" }, { status: 409 });

  const payload = {
    entity: RTFCT_CONNECT_ENTITY,
    checkout_id: checkoutId,
    tier: { id: tier.id, name: tier.name, price_label: tier.priceLabel, interval: tier.interval },
    commercial: {
      wholesale_sub_vault_count: msa.wholesaleSubVaultCount,
      annual_commitment_cents: msa.annualCommitmentCents,
    },
    admin: msa.admin,
    legal: { signer_name: msa.signerName, executed_at: msa.legalExecutedAt, execution_ip: msa.legalIp },
    connect: {
      domain: body.domain.trim().toLowerCase(),
      logo: isPlainObject(body.logo) ? body.logo : null,
      policy: body.policy,
    },
  };

  const webhookUrl = process.env.ATLAS1_PROVISION_WEBHOOK_URL?.trim();
  if (!webhookUrl) {
    await recordProvisionRequest({ checkoutId, payload, atlasStatus: null, atlasResponse: "atlas_webhook_not_configured" });
    return NextResponse.json({ error: "atlas_webhook_not_configured" }, { status: 501 });
  }

  const serialized = JSON.stringify(payload);
  const secret = process.env.ATLAS1_PROVISION_WEBHOOK_SECRET?.trim();
  const response = await fetch(webhookUrl, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-rtfct-entity": RTFCT_CONNECT_ENTITY,
      ...(secret ? { "x-rtfct-signature": `sha256=${await signPayload(secret, serialized)}` } : {}),
    },
    body: serialized,
  });
  const responseText = await response.text();
  await recordProvisionRequest({
    checkoutId,
    payload,
    atlasStatus: response.status,
    atlasResponse: responseText.slice(0, 4000),
  });
  await recordConnectEvent({
    checkoutId,
    kind: response.ok ? "atlas1_provision_dispatched" : "atlas1_provision_failed",
    detail: { status: response.status, response: responseText.slice(0, 1000) },
  });

  if (!response.ok) return NextResponse.json({ error: "atlas_dispatch_failed" }, { status: 502 });
  return NextResponse.json({ ok: true, status: response.status });
}
