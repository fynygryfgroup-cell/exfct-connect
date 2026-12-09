/**
 * Documenso (self-hosted, sign.exfct.com) v2 API client: one envelope per
 * packet, one signer, a signature field placed from the packet's signature box.
 * Documenso sends no email of its own (distributionMethod NONE); Connect mails
 * the branded link and embeds the signer through /embed/sign/<token>.
 *
 * Server-side only. The API token comes from env and is never logged.
 */

import { constantTimeEqual } from "@/lib/accounts/crypto";
import type { SignatureBox } from "@/lib/pdf";

export interface DocumensoConfig {
  baseUrl: string;
  apiToken: string;
}

export interface DocumensoRequestRef {
  envelopeId: string;
  recipientToken: string;
}

export interface DocumensoStatus {
  found: boolean;
  signed: boolean;
  signedAt: string | null;
}

/** The PDF page Connect's packet renders on (US Letter, points). */
const PAGE_WIDTH_PT = 612;
const PAGE_HEIGHT_PT = 792;

const NO_EMAILS = {
  recipientSigningRequest: false,
  recipientRemoved: false,
  recipientSigned: false,
  documentPending: false,
  documentCompleted: false,
  documentDeleted: false,
  ownerDocumentCompleted: false,
  ownerRecipientExpired: false,
  ownerDocumentCreated: false,
};

export function documensoConfig(): DocumensoConfig | null {
  const baseUrl = process.env.DOCUMENSO_BASE_URL?.trim().replace(/\/+$/, "");
  const apiToken = process.env.DOCUMENSO_API_TOKEN?.trim();
  if (!baseUrl || !apiToken) return null;
  return { baseUrl, apiToken };
}

const api = (cfg: DocumensoConfig, path: string) => `${cfg.baseUrl}/api/v2${path}`;
const auth = (cfg: DocumensoConfig) => ({ Authorization: cfg.apiToken, Accept: "application/json" });

/** Documenso positions fields in percent of the page from the top-left corner. */
export function signatureBoxToField(box: SignatureBox) {
  const pct = (v: number, of: number) => Math.min(100, Math.max(0, Math.round((v / of) * 10000) / 100));
  return {
    type: "SIGNATURE" as const,
    identifier: 0,
    page: box.page,
    positionX: pct(box.left, PAGE_WIDTH_PT),
    positionY: pct(box.top, PAGE_HEIGHT_PT),
    width: pct(box.width, PAGE_WIDTH_PT),
    height: pct(box.height, PAGE_HEIGHT_PT),
  };
}

function base64ToBytes(b64: string): Uint8Array<ArrayBuffer> {
  const bin = atob(b64);
  const out = new Uint8Array(new ArrayBuffer(bin.length));
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

type EnvelopeView = {
  status?: string;
  completedAt?: string | null;
  recipients?: { token?: string; email?: string; signingStatus?: string; signedAt?: string | null }[];
  envelopeItems?: { id?: string; order?: number }[];
};

async function getEnvelope(cfg: DocumensoConfig, envelopeId: string): Promise<EnvelopeView | null> {
  const res = await fetch(api(cfg, `/envelope/${encodeURIComponent(envelopeId)}`), { headers: auth(cfg) });
  if (!res.ok) return null;
  return (await res.json()) as EnvelopeView;
}

export async function createEnvelope(
  cfg: DocumensoConfig,
  input: {
    title: string;
    externalId: string;
    pdfBase64: string;
    signatureBox?: SignatureBox | undefined;
    signerEmail: string;
    signerName: string;
  },
): Promise<DocumensoRequestRef> {
  const payload = {
    title: input.title.slice(0, 255),
    type: "DOCUMENT",
    externalId: input.externalId,
    recipients: [
      {
        email: input.signerEmail,
        name: input.signerName,
        role: "SIGNER",
        fields: input.signatureBox ? [signatureBoxToField(input.signatureBox)] : [],
      },
    ],
    meta: { distributionMethod: "NONE", emailSettings: NO_EMAILS, language: "en" },
  };
  const form = new FormData();
  form.append("payload", JSON.stringify(payload));
  form.append("files", new Blob([base64ToBytes(input.pdfBase64)], { type: "application/pdf" }), "agreement.pdf");
  const created = await fetch(api(cfg, "/envelope/create"), { method: "POST", headers: auth(cfg), body: form });
  const createdJson = (await created.json().catch(() => null)) as { id?: string; message?: string } | null;
  if (!created.ok || !createdJson?.id) {
    throw new Error(`documenso_create_failed:${createdJson?.message ?? created.status}`);
  }
  const envelopeId = createdJson.id;
  const sent = await fetch(api(cfg, "/envelope/distribute"), {
    method: "POST",
    headers: { ...auth(cfg), "Content-Type": "application/json" },
    body: JSON.stringify({ envelopeId, meta: { distributionMethod: "NONE", emailSettings: NO_EMAILS } }),
  });
  const sentJson = (await sent.json().catch(() => null)) as
    | { success?: boolean; recipients?: { token?: string; email?: string }[]; message?: string }
    | null;
  if (!sent.ok || !sentJson?.success) {
    throw new Error(`documenso_distribute_failed:${sentJson?.message ?? sent.status}`);
  }
  const recipientToken = sentJson.recipients?.find((r) => r.email === input.signerEmail)?.token ?? sentJson.recipients?.[0]?.token;
  if (!recipientToken) throw new Error("documenso_signer_missing");
  return { envelopeId, recipientToken };
}

export async function getEnvelopeStatus(cfg: DocumensoConfig, envelopeId: string): Promise<DocumensoStatus> {
  const env = await getEnvelope(cfg, envelopeId);
  if (!env) return { found: false, signed: false, signedAt: null };
  const signedAt = env.completedAt ?? env.recipients?.map((r) => r.signedAt).filter(Boolean).sort().pop() ?? null;
  return { found: true, signed: env.status === "COMPLETED", signedAt: signedAt ?? null };
}

/** The completed PDF: signatures, EXFCT signing certificate and Documenso's audit page. */
export async function downloadSignedEnvelope(
  cfg: DocumensoConfig,
  envelopeId: string,
): Promise<{ ok: true; bytes: Uint8Array } | { ok: false; error: string }> {
  try {
    const env = await getEnvelope(cfg, envelopeId);
    if (!env) return { ok: false, error: "documenso_pdf:envelope_not_found" };
    if (env.status !== "COMPLETED") return { ok: false, error: "documenso_pdf:not_completed" };
    const item = [...(env.envelopeItems ?? [])].sort((a, b) => (a.order ?? 0) - (b.order ?? 0))[0];
    if (!item?.id) return { ok: false, error: "documenso_pdf:no_item" };
    const res = await fetch(api(cfg, `/envelope/item/${encodeURIComponent(item.id)}/download?version=signed`), {
      headers: { Authorization: cfg.apiToken },
    });
    if (!res.ok) return { ok: false, error: `documenso_pdf:${res.status}` };
    const bytes = new Uint8Array(await res.arrayBuffer());
    if (bytes.byteLength < 5 || String.fromCharCode(...bytes.slice(0, 5)) !== "%PDF-") {
      return { ok: false, error: "documenso_pdf:not_pdf" };
    }
    return { ok: true, bytes };
  } catch {
    return { ok: false, error: "documenso_pdf:unreachable" };
  }
}

/**
 * The embedded signer. Options ride in the URL fragment, which the browser never
 * sends to the server, so name and email do not land in Documenso's access log.
 */
export function embedSigningUrl(
  cfg: DocumensoConfig,
  recipientToken: string,
  signer: { name: string; email: string },
): string {
  const options = {
    name: signer.name,
    email: signer.email,
    lockName: true,
    lockEmail: true,
    language: "en",
    darkModeDisabled: true,
    allowDocumentRejection: false,
    css: EMBED_CSS,
  };
  const encoded = btoa(encodeURIComponent(JSON.stringify(options)));
  return `${cfg.baseUrl}/embed/sign/${encodeURIComponent(recipientToken)}#${encoded}`;
}

/** Montserrat and the EXFCT gold on Documenso's embed (needs the org's embedSigningWhiteLabel claim). */
const EMBED_CSS = [
  // Served by the signing host itself (/opt/exfct-sign/fonts), so the signer's browser never calls a third-party font CDN.
  ...[300, 400, 500].map(
    (w) => `@font-face{font-family:'Montserrat';font-weight:${w};font-display:swap;src:url('/exfct-fonts/montserrat-latin-${w}-normal.woff2') format('woff2')}`,
  ),
  "*{font-family:'Montserrat',sans-serif!important}",
  ":root{--primary:43 52% 54%;--primary-foreground:240 7% 4%;--radius:0}",
].join("");

/** Documenso v1 webhooks carry the shared secret verbatim in X-Documenso-Secret. */
export function verifyDocumensoSecret(received: string | null, expected: string | undefined): boolean {
  if (!received || !expected) return false;
  const enc = new TextEncoder();
  const a = enc.encode(received);
  const b = enc.encode(expected);
  if (a.byteLength !== b.byteLength) return false;
  return constantTimeEqual(a, b);
}
