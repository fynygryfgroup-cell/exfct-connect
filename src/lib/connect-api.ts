import "server-only";

import type { RtfctConnectAdmin } from "@/lib/rtfct-connect-tiers";

/**
 * Server-only HTTP facade for RTFCT Connect tenant onboarding operations.
 * Exposes documented request/response fields only — no sovereign substrate internals.
 */

const ADMIN_PATH_PREFIX = "/api/connect";

export class ConnectConfigurationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ConnectConfigurationError";
  }
}

export class ConnectApiError extends Error {
  constructor(
    message: string,
    public readonly httpStatus: number,
    public readonly responseBody?: unknown,
  ) {
    super(message);
    this.name = "ConnectApiError";
  }
}

export type ConnectOnboardingType = "standard" | "hybrid" | "byop";

/** Statutory identifiers accepted by Connect for compliance profiling (public catalog). */
export type ConnectComplianceFramework =
  | "tx_traiga"
  | "co_caia"
  | "ca_ab_2013"
  | "ca_sb_942"
  | "gdpr"
  | "soc2";

export type RegisterTenantInput = {
  organization_name: string;
  contact_email: string;
  onboarding_type: ConnectOnboardingType;
};

/** Minimal successful registration envelope — aligns with documented 201 responses. */
export type RegisterTenantResult = {
  tenant_id: string;
  api_key: string;
  status?: string | undefined;
  organization_name?: string | undefined;
  onboarding_type?: string | undefined;
};

export type GcContact = {
  name: string;
  firm: string;
  email: string;
};

/** Request body shape for POST /api/connect/tenants/:id/compliance (surface fields only). */
export type SetConnectComplianceInput = {
  frameworks: ConnectComplianceFramework[];
  retention_days: number;
  requires_hardware_signing: boolean;
  jurisdictions: string[];
  gc_contact: GcContact;
  notes?: string | null;
};

function connectBaseUrl(): string {
  const raw = process.env.CONNECT_BASE_URL?.trim();
  return raw ? raw.replace(/\/$/, "") : "https://connect.rtfct.net";
}

function adminBearerToken(): string {
  const token = process.env.BEARER_TOKEN?.trim();
  if (!token) throw new ConnectConfigurationError("BEARER_TOKEN is not configured for Connect admin operations.");
  return token;
}

function allowedFramework(token: string): ConnectComplianceFramework | null {
  const v = token.trim().toLowerCase();
  switch (v) {
    case "tx_traiga":
    case "co_caia":
    case "ca_ab_2013":
    case "ca_sb_942":
    case "gdpr":
    case "soc2":
      return v;
    default:
      return null;
  }
}

export function parseComplianceFrameworksFromEnv(): ConnectComplianceFramework[] {
  const raw = process.env.CONNECT_COMPLIANCE_FRAMEWORKS?.trim();
  const source = raw && raw.length > 0 ? raw : "co_caia";
  const list = [...new Set(source.split(/[\s,]+/).map((s) => s.trim()).filter(Boolean))];
  const out: ConnectComplianceFramework[] = [];
  for (const entry of list) {
    const f = allowedFramework(entry);
    if (f) out.push(f);
  }
  return out.length ? out : ["co_caia"];
}

function jurisdictionsForFrameworks(frameworks: readonly ConnectComplianceFramework[]): string[] {
  const regions = new Set<string>();
  for (const fw of frameworks) {
    switch (fw) {
      case "co_caia":
        regions.add("CO");
        break;
      case "tx_traiga":
        regions.add("TX");
        break;
      case "ca_ab_2013":
      case "ca_sb_942":
        regions.add("CA");
        break;
      case "gdpr":
        regions.add("EU");
        break;
      case "soc2":
        regions.add("US");
        break;
      default:
        break;
    }
  }
  return regions.size ? [...regions] : ["US"];
}

export function defaultStandardCompliancePayload(admin: RtfctConnectAdmin): SetConnectComplianceInput {
  const frameworks = parseComplianceFrameworksFromEnv();
  const envRetention = Number.parseInt(process.env.CONNECT_COMPLIANCE_RETENTION_DAYS?.trim() || "", 10);
  const retention = Number.isFinite(envRetention) && envRetention >= 1095 ? envRetention : 1095;

  return {
    frameworks,
    retention_days: retention,
    requires_hardware_signing: false,
    jurisdictions: jurisdictionsForFrameworks(frameworks),
    gc_contact: {
      name: admin.name,
      firm: admin.company,
      email: admin.email,
    },
    notes: "Provisioned during RTFCT Connect checkout (standard track).",
  };
}

async function readJsonBody(response: Response): Promise<unknown> {
  const text = await response.text();
  if (!text.trim()) return null;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

async function adminRequest(path: string, init: RequestInit): Promise<Response> {
  const url = `${connectBaseUrl()}${path}`;
  const headers = new Headers(init.headers);
  headers.set("authorization", `Bearer ${adminBearerToken()}`);
  if (init.body && !headers.has("content-type")) {
    headers.set("content-type", "application/json");
  }
  return fetch(url, { ...init, headers });
}

async function parseOrThrow(response: Response, context: string): Promise<unknown> {
  const body = await readJsonBody(response);
  if (!response.ok) {
    const detail =
      body && typeof body === "object" && body !== null && "error" in body ?
        String((body as { error?: unknown }).error)
      : typeof body === "string" ? body
      : `HTTP ${response.status}`;
    throw new ConnectApiError(`${context}: ${detail}`, response.status, body);
  }
  return body;
}

export async function registerTenant(input: RegisterTenantInput): Promise<RegisterTenantResult> {
  const response = await adminRequest(`${ADMIN_PATH_PREFIX}/tenants`, {
    method: "POST",
    body: JSON.stringify(input),
  });
  const body = await parseOrThrow(response, "register_tenant_failed");
  if (!body || typeof body !== "object") {
    throw new ConnectApiError("register_tenant_invalid_response", response.status, body);
  }
  const o = body as Record<string, unknown>;
  const tenantId = typeof o.tenant_id === "string" ? o.tenant_id.trim() : "";
  const apiKey = typeof o.api_key === "string" ? o.api_key.trim() : "";
  if (!tenantId || !apiKey) {
    throw new ConnectApiError("register_tenant_missing_credentials", response.status, body);
  }
  return {
    tenant_id: tenantId,
    api_key: apiKey,
    status: typeof o.status === "string" ? o.status : undefined,
    organization_name: typeof o.organization_name === "string" ? o.organization_name : undefined,
    onboarding_type: typeof o.onboarding_type === "string" ? o.onboarding_type : undefined,
  };
}

/** Confirms provisioning step completed successfully (opaque boolean flags only). */
export async function provisionTenant(tenantId: string): Promise<void> {
  const id = tenantId.trim();
  if (!id) throw new ConnectApiError("provision_tenant_invalid_id", 400);
  const response = await adminRequest(`${ADMIN_PATH_PREFIX}/tenants/${encodeURIComponent(id)}/provision`, {
    method: "POST",
  });
  await parseOrThrow(response, "provision_tenant_failed");
}

export async function setCompliance(tenantId: string, payload: SetConnectComplianceInput): Promise<void> {
  const id = tenantId.trim();
  if (!id) throw new ConnectApiError("set_compliance_invalid_id", 400);
  const response = await adminRequest(`${ADMIN_PATH_PREFIX}/tenants/${encodeURIComponent(id)}/compliance`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
  await parseOrThrow(response, "set_compliance_failed");
}

/**
 * Executes the canonical standard-track registration + provisioning + compliance sequence.
 */
export async function orchestrateStandardTenantFromCheckout(admin: RtfctConnectAdmin): Promise<RegisterTenantResult> {
  const registered = await registerTenant({
    organization_name: admin.company,
    contact_email: admin.email,
    onboarding_type: "standard",
  });
  await provisionTenant(registered.tenant_id);
  await setCompliance(registered.tenant_id, defaultStandardCompliancePayload(admin));
  return registered;
}
