import { NextResponse } from "next/server";
import {
  ConnectApiError,
  ConnectConfigurationError,
  orchestrateStandardTenantFromCheckout,
} from "@/lib/connect-api";
import { connectAnnualCommitmentCents } from "@/lib/connect-intake";
import { fireTrustFirstMsaExecutedWebhook } from "@/lib/connect-n8n-webhooks";
import { getRequestIp, getRtfctConnectTier, parseAdmin, recordMsaExecution } from "@/lib/rtfct-connect";

export const runtime = "edge";

type MsaBody = {
  tierId?: unknown;
  admin?: unknown;
  accepted?: unknown;
  signerName?: unknown;
  wholesaleSubVaultCount?: unknown;
};

function parseWholesaleSubVaultCount(raw: unknown, tierId: string): number {
  if (tierId !== "sovereign_vault") return 0;
  const n = typeof raw === "number" ? raw : typeof raw === "string" ? Number.parseInt(raw, 10) : 0;
  if (!Number.isFinite(n)) return 0;
  return Math.min(500, Math.max(0, Math.floor(n)));
}

const UPSTREAM_BODY_MAX = 8000;

function jsonSerializableUnknown(value: unknown): unknown {
  if (value === null || typeof value === "string" || typeof value === "number" || typeof value === "boolean") return value;
  if (value === undefined) return undefined;
  try {
    return JSON.parse(JSON.stringify(value));
  } catch {
    return String(value);
  }
}

function truncateUpstreamString(s: string): string {
  if (s.length <= UPSTREAM_BODY_MAX) return s;
  return `${s.slice(0, UPSTREAM_BODY_MAX)}\n…truncated`;
}

export async function POST(request: Request): Promise<Response> {
  let body: MsaBody;
  try {
    body = (await request.json()) as MsaBody;
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }

  const tier = getRtfctConnectTier(body.tierId);
  const admin = parseAdmin(body.admin);
  const signerName = typeof body.signerName === "string" ? body.signerName.trim() : "";
  if (!tier || !admin || body.accepted !== true || !signerName) {
    return NextResponse.json({ error: "validation_failed" }, { status: 400 });
  }

  const wholesaleSubVaultCount = parseWholesaleSubVaultCount(body.wholesaleSubVaultCount, tier.id);
  const annualCommitmentCents = connectAnnualCommitmentCents({
    tierId: tier.id,
    admin,
    wholesaleSubVaultCount,
  });

  let connectTenantId: string | null = null;
  let connectTenantApiKey: string | null = null;

  try {
    const sovereign = await orchestrateStandardTenantFromCheckout(admin);
    connectTenantId = sovereign.tenant_id;
    connectTenantApiKey = sovereign.api_key;
  } catch (error) {
    if (error instanceof ConnectConfigurationError) {
      console.error(error);
      return NextResponse.json({ error: "connect_admin_not_configured" }, { status: 501 });
    }
    if (error instanceof ConnectApiError) {
      console.error(
        "Connect API Failure (full)",
        {
          message: error.message,
          name: error.name,
          httpStatus: error.httpStatus,
          responseBody: error.responseBody,
          stack: error.stack,
        },
        error,
      );

      let upstream_detail: string | undefined;
      if (error.responseBody !== undefined && error.responseBody !== null) {
        if (typeof error.responseBody === "string") upstream_detail = truncateUpstreamString(error.responseBody);
        else {
          const normalized = jsonSerializableUnknown(error.responseBody);
          let serialized: string;
          if (typeof normalized === "string") serialized = normalized;
          else {
            try {
              serialized = JSON.stringify(normalized);
            } catch {
              serialized = String(normalized);
            }
          }
          upstream_detail = truncateUpstreamString(serialized);
        }
      }

      return NextResponse.json(
        {
          error: "connect_provisioning_failed",
          message: error.message,
          upstream_http_status: error.httpStatus,
          ...(upstream_detail ? { upstream_detail } : {}),
        },
        { status: 502 },
      );
    }
    console.error(error);
    const fallback =
      error instanceof Error && error.message ? error.message : "connect_provisioning_failed";
    return NextResponse.json({ error: "connect_provisioning_failed", message: fallback }, { status: 502 });
  }

  try {
    const record = await recordMsaExecution({
      tierId: tier.id,
      admin,
      signerName,
      ip: getRequestIp(),
      userAgent: request.headers.get("user-agent"),
      wholesaleSubVaultCount,
      annualCommitmentCents,
      connectTenantId,
      connectTenantApiKey,
    });

    fireTrustFirstMsaExecutedWebhook({
      event: "msa_executed_trust_first",
      checkout_id: record.id,
      tier_id: record.tierId,
      connect_tenant_id: record.connectTenantId,
      legal_executed_at: record.legalExecutedAt,
      activation_timestamp_iso: record.legalExecutedAt,
      company: record.admin.company.trim(),
      signer_email: record.admin.email.trim(),
    });

    return NextResponse.json({
      ok: true,
      checkout_id: record.id,
      legal_executed_at: record.legalExecutedAt,
      entity: "CIVITAS_LLC",
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error("RTFCT Connect MSA execution failed after successful Connect provisioning — reconcile orphan tenant.", {
      connectTenantId,
      reason: message,
    });
    return NextResponse.json(
      {
        error: "msa_execution_persistence_failed",
        message,
      },
      { status: 500 },
    );
  }
}
