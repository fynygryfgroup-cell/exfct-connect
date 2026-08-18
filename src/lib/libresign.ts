/**
 * LibreSign (Nextcloud) v14 client — create a signature request, poll its
 * status, and cancel it. External signers are identified by email with the
 * "Click to sign" method, so LibreSign emails them the signing link directly.
 *
 * All calls are server-side only. Credentials come from env and are sent via
 * HTTP Basic auth with the required OCS-APIRequest header; nothing is logged.
 */

export interface LibreSignConfig {
  baseUrl: string;
  username: string;
  appPassword: string;
}

export interface CreateSignatureRequestInput {
  name: string;
  pdfBase64: string;
  signerEmail: string;
  signerName: string;
}

export interface LibreSignRequestRef {
  fileId: number;
  uuid: string;
  statusText: string;
}

export interface LibreSignStatus {
  found: boolean;
  status: number;
  statusText: string;
  /** True once every required signer has signed (LibreSign status 3 = signed). */
  signed: boolean;
  signedAt: string | null;
}

/** Resolve config from env, or null when signing is not configured. */
export function libreSignConfig(): LibreSignConfig | null {
  const baseUrl = process.env.NEXTCLOUD_BASE_URL?.trim().replace(/\/+$/, "");
  const username = process.env.NEXTCLOUD_SIGNING_USERNAME?.trim();
  const appPassword = process.env.NEXTCLOUD_SIGNING_APP_PASSWORD?.trim();
  if (!baseUrl || !username || !appPassword) return null;
  return { baseUrl, username, appPassword };
}

function apiBase(cfg: LibreSignConfig): string {
  return `${cfg.baseUrl}/ocs/v2.php/apps/libresign/api/v1`;
}

function authHeaders(cfg: LibreSignConfig): Record<string, string> {
  const basic = btoa(`${cfg.username}:${cfg.appPassword}`);
  return {
    Authorization: `Basic ${basic}`,
    "OCS-APIRequest": "true",
    Accept: "application/json",
  };
}

type OcsEnvelope<T> = { ocs?: { meta?: { statuscode?: number }; data?: T } };

export async function createSignatureRequest(
  cfg: LibreSignConfig,
  input: CreateSignatureRequestInput,
): Promise<LibreSignRequestRef> {
  const res = await fetch(`${apiBase(cfg)}/request-signature`, {
    method: "POST",
    headers: { ...authHeaders(cfg), "Content-Type": "application/json" },
    body: JSON.stringify({
      name: input.name,
      file: { base64: input.pdfBase64 },
      signers: [
        {
          identifyMethods: [{ method: "email", value: input.signerEmail }],
          displayName: input.signerName,
        },
      ],
    }),
  });
  const json = (await res.json()) as OcsEnvelope<{
    id?: number;
    uuid?: string;
    statusText?: string;
    message?: string;
  }>;
  const data = json.ocs?.data;
  if (!res.ok || json.ocs?.meta?.statuscode !== 200 || !data?.id || !data?.uuid) {
    throw new Error(`libresign_create_failed:${data?.message ?? res.status}`);
  }
  return { fileId: data.id, uuid: data.uuid, statusText: data.statusText ?? "" };
}

export async function getSignatureStatus(
  cfg: LibreSignConfig,
  fileId: number,
): Promise<LibreSignStatus> {
  const res = await fetch(`${apiBase(cfg)}/file/list`, { headers: authHeaders(cfg) });
  const json = (await res.json()) as OcsEnvelope<{
    data?: Array<{
      id?: number;
      status?: number;
      statusText?: string;
      signers?: Array<{ signed?: string | null }>;
    }>;
  }>;
  const rows = json.ocs?.data?.data ?? [];
  const row = rows.find((r) => r.id === fileId);
  if (!row) return { found: false, status: -1, statusText: "not_found", signed: false, signedAt: null };
  const signers = row.signers ?? [];
  const allSigned = signers.length > 0 && signers.every((s) => Boolean(s.signed));
  const signedAt = signers.map((s) => s.signed).filter(Boolean).sort().pop() ?? null;
  return {
    found: true,
    status: typeof row.status === "number" ? row.status : -1,
    statusText: row.statusText ?? "",
    signed: allSigned || row.status === 3,
    signedAt: signedAt ?? null,
  };
}

export async function cancelSignatureRequest(cfg: LibreSignConfig, fileId: number): Promise<boolean> {
  const res = await fetch(`${apiBase(cfg)}/sign/file_id/${fileId}`, {
    method: "DELETE",
    headers: authHeaders(cfg),
  });
  return res.ok;
}

/** Public page a signer visits (LibreSign emails this link on request creation). */
export function signerUrl(cfg: LibreSignConfig, uuid: string): string {
  return `${cfg.baseUrl}/apps/libresign/p/sign/${uuid}`;
}
