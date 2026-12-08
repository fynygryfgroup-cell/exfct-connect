/**
 * LibreSign (Nextcloud) v14 client — create a signature request, poll its
 * status, and cancel it. External signers are identified by email with the
 * "Click to sign" method; their notification is sent separately after creation.
 *
 * All calls are server-side only. Credentials come from env and are sent via
 * HTTP Basic auth with the required OCS-APIRequest header; nothing is logged.
 */

import type { SignatureBox } from "@/lib/pdf";

export interface LibreSignConfig {
  baseUrl: string;
  username: string;
  appPassword: string;
}

export interface CreateSignatureRequestInput {
  name: string;
  pdfBase64: string;
  /** Where the signer's signature field goes. Without one there is nowhere to sign. */
  signatureBox?: SignatureBox;
  signerEmail: string;
  signerName: string;
}

export interface LibreSignRequestRef {
  fileId: number;
  /** Identifies the document. Used to poll status and to build the PDF link. */
  uuid: string;
  /**
   * Identifies the signer's own request. This — not the document uuid — is what
   * the public signing page is keyed on, and it is what LibreSign emails out.
   */
  signRequestUuid: string | null;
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

type SignerRow = {
  signed?: string | null;
  sign_request_uuid?: string;
  signRequestId?: number;
};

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
          // Connect sends the branded signing email itself; LibreSign's own mail is unbranded.
          notify: 0,
        },
      ],
    }),
  });
  const json = (await res.json()) as OcsEnvelope<{
    id?: number;
    uuid?: string;
    statusText?: string;
    message?: string;
    signers?: SignerRow[];
  }>;
  const data = json.ocs?.data;
  if (!res.ok || json.ocs?.meta?.statuscode !== 200 || !data?.id || !data?.uuid) {
    throw new Error(`libresign_create_failed:${data?.message ?? res.status}`);
  }
  const signRequestUuid =
    data.signers?.[0]?.sign_request_uuid ?? (await fetchSignRequestUuid(cfg, data.uuid));
  if (input.signatureBox) {
    const signRequestId =
      data.signers?.[0]?.signRequestId ?? (await fetchDocument(cfg, data.uuid))?.signers?.[0]?.signRequestId;
    if (!signRequestId) throw new Error("libresign_signer_missing");
    await placeSignatureField(cfg, data.uuid, data.id, signRequestId, input.signatureBox);
  }
  return {
    fileId: data.id,
    uuid: data.uuid,
    signRequestUuid,
    statusText: data.statusText ?? "",
  };
}

/** Put the signer's signature field on the document so the signing page has a place to sign. */
async function placeSignatureField(
  cfg: LibreSignConfig,
  uuid: string,
  fileId: number,
  signRequestId: number,
  box: SignatureBox,
): Promise<void> {
  const res = await fetch(`${apiBase(cfg)}/request-signature`, {
    method: "PATCH",
    headers: { ...authHeaders(cfg), "Content-Type": "application/json" },
    // No `signers` here: resending the existing signer makes LibreSign email a
    // "changes to a file" notice on top of the create email.
    body: JSON.stringify({
      uuid,
      visibleElements: [
        {
          elementId: 0,
          signRequestId,
          fileId,
          type: "signature",
          coordinates: {
            page: box.page,
            left: box.left,
            top: box.top,
            width: box.width,
            height: box.height,
          },
        },
      ],
    }),
  });
  const json = (await res.json().catch(() => null)) as OcsEnvelope<{ message?: string }> | null;
  if (!res.ok || json?.ocs?.meta?.statuscode !== 200) {
    throw new Error(`libresign_field_failed:${json?.ocs?.data?.message ?? res.status}`);
  }
}

/**
 * LibreSign only returns a sign request uuid to the signer, never to the document
 * owner, so read it from the rtfctbrand app on the signing host when the document
 * view lacks it. A missing uuid costs us the signing link; not fatal.
 */
export async function fetchSignRequestUuid(cfg: LibreSignConfig, uuid: string): Promise<string | null> {
  try {
    const doc = await fetchDocument(cfg, uuid);
    const own = doc?.signers?.[0]?.sign_request_uuid;
    if (own) return own;
    const res = await fetch(`${cfg.baseUrl}/ocs/v2.php/apps/rtfctbrand/api/v1/sign-request/${encodeURIComponent(uuid)}`, {
      headers: authHeaders(cfg),
    });
    const json = (await res.json().catch(() => null)) as OcsEnvelope<{ signers?: SignerRow[] }> | null;
    if (!res.ok || json?.ocs?.meta?.statuscode !== 200) return null;
    return json.ocs?.data?.signers?.[0]?.sign_request_uuid ?? null;
  } catch {
    return null;
  }
}

/** The signer's page on LibreSign, from the sign request uuid. */
export const signingUrl = (cfg: LibreSignConfig, signRequestUuid: string) =>
  `${cfg.baseUrl}/apps/libresign/p/sign/${encodeURIComponent(signRequestUuid)}`;

export async function notifySigners(
  cfg: LibreSignConfig,
  fileId: number,
  signerEmail: string,
): Promise<boolean> {
  try {
    const res = await fetch(`${apiBase(cfg)}/notify/signers`, {
      method: "POST",
      headers: { ...authHeaders(cfg), "Content-Type": "application/json" },
      body: JSON.stringify({
        fileId,
        signers: [{ email: signerEmail }],
      }),
    });
    const json = (await res.json()) as OcsEnvelope<unknown>;
    return res.ok && json.ocs?.meta?.statuscode === 200;
  } catch {
    return false;
  }
}

async function fetchDocument(
  cfg: LibreSignConfig,
  uuid: string,
): Promise<{ status?: number; statusText?: string; signers?: SignerRow[] } | null> {
  const res = await fetch(`${apiBase(cfg)}/file/validate/uuid/${uuid}`, {
    headers: authHeaders(cfg),
  });
  const json = (await res.json()) as OcsEnvelope<{
    status?: number;
    statusText?: string;
    signers?: SignerRow[];
  }>;
  if (!res.ok || json.ocs?.meta?.statuscode !== 200) return null;
  return json.ocs?.data ?? null;
}

/**
 * Polls one document. Uses `file/validate/uuid` rather than `file/list`, because
 * the list endpoint omits the `signers` array entirely — against it, per-signer
 * completion is invisible and only the document status is usable.
 */
export async function getSignatureStatus(
  cfg: LibreSignConfig,
  uuid: string,
): Promise<LibreSignStatus> {
  const row = await fetchDocument(cfg, uuid);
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

/**
 * Public page a signer visits. Keyed on the signer's own uuid
 * (`sign_request_uuid`), not the document uuid — the document uuid 404s here.
 */
export function signerUrl(cfg: LibreSignConfig, uuid: string): string {
  return `${cfg.baseUrl}/apps/libresign/p/sign/${uuid}`;
}

/** Downloads the signed PDF of a fully-signed document by file uuid (`/apps/libresign/p/pdf/{uuid}`; `/pdf/{uuid}` wants a sign-request uuid). */
export async function downloadSignedPdf(
  cfg: LibreSignConfig,
  uuid: string,
): Promise<{ ok: true; bytes: Uint8Array } | { ok: false; error: string }> {
  try {
    const res = await fetch(`${cfg.baseUrl}/index.php/apps/libresign/p/pdf/${uuid}`, { headers: authHeaders(cfg) });
    if (!res.ok) return { ok: false, error: `libresign_pdf:${res.status}` };
    const bytes = new Uint8Array(await res.arrayBuffer());
    if (bytes.byteLength < 5 || String.fromCharCode(...bytes.slice(0, 5)) !== "%PDF-") {
      return { ok: false, error: "libresign_pdf:not_pdf" };
    }
    return { ok: true, bytes };
  } catch {
    return { ok: false, error: "libresign_pdf:unreachable" };
  }
}
