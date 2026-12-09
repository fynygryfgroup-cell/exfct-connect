/**
 * Which e-signature service a deal's packet lives on. New packets go to
 * Documenso when SIGNING_PROVIDER=documenso and it is configured; deals already
 * on LibreSign stay there until they are signed.
 */

import {
  createEnvelope,
  documensoConfig,
  downloadSignedEnvelope,
  embedSigningUrl,
  getEnvelopeStatus,
} from "@/lib/documenso";
import {
  createSignatureRequest,
  downloadSignedPdf,
  fetchSignRequestUuid,
  getSignatureStatus,
  libreSignConfig,
  signerUrl,
} from "@/lib/libresign";
import type { SignatureBox } from "@/lib/pdf";

export type SigningProvider = "libresign" | "documenso";

export interface SigningRef {
  provider: SigningProvider;
  fileId: number | null;
  /** LibreSign document uuid, or the Documenso envelope id. */
  uuid: string;
  /** LibreSign sign request uuid, or the Documenso recipient token. */
  signRequestUuid: string | null;
}

/** The slice of a deal the signing calls need. */
export interface SigningDeal {
  contactName: string;
  contactEmail: string;
  signingProvider: SigningProvider;
  libresignUuid: string | null;
  libresignSignRequestUuid: string | null;
}

export function newPacketProvider(): SigningProvider | null {
  const wanted = process.env.SIGNING_PROVIDER?.trim().toLowerCase();
  if (wanted === "documenso") return documensoConfig() ? "documenso" : null;
  return libreSignConfig() ? "libresign" : null;
}

export function providerConfigured(provider: SigningProvider): boolean {
  return provider === "documenso" ? Boolean(documensoConfig()) : Boolean(libreSignConfig());
}

export async function createSigning(
  provider: SigningProvider,
  input: {
    dealId: string;
    name: string;
    pdfBase64: string;
    signatureBox?: SignatureBox;
    signerEmail: string;
    signerName: string;
  },
): Promise<SigningRef> {
  if (provider === "documenso") {
    const cfg = documensoConfig();
    if (!cfg) throw new Error("documenso_not_configured");
    const ref = await createEnvelope(cfg, {
      title: input.name,
      externalId: input.dealId,
      pdfBase64: input.pdfBase64,
      signatureBox: input.signatureBox,
      signerEmail: input.signerEmail,
      signerName: input.signerName,
    });
    return { provider, fileId: null, uuid: ref.envelopeId, signRequestUuid: ref.recipientToken };
  }
  const cfg = libreSignConfig();
  if (!cfg) throw new Error("libresign_not_configured");
  const ref = await createSignatureRequest(cfg, input);
  return { provider, fileId: ref.fileId, uuid: ref.uuid, signRequestUuid: ref.signRequestUuid };
}

/** The page the signer signs on, embedded in Connect's SIGN step. */
export function signerPageUrl(deal: SigningDeal): string | null {
  if (!deal.libresignSignRequestUuid) return null;
  if (deal.signingProvider === "documenso") {
    const cfg = documensoConfig();
    return cfg
      ? embedSigningUrl(cfg, deal.libresignSignRequestUuid, { name: deal.contactName, email: deal.contactEmail })
      : null;
  }
  const cfg = libreSignConfig();
  return cfg ? signerUrl(cfg, deal.libresignSignRequestUuid) : null;
}

/** LibreSign sometimes withholds the signer uuid at create time; Documenso always returns its token. */
export async function backfillSignerRef(deal: SigningDeal): Promise<string | null> {
  if (deal.signingProvider !== "libresign" || deal.libresignSignRequestUuid || !deal.libresignUuid) return null;
  const cfg = libreSignConfig();
  return cfg ? fetchSignRequestUuid(cfg, deal.libresignUuid) : null;
}

export async function isPacketSigned(deal: SigningDeal): Promise<boolean> {
  if (!deal.libresignUuid) return false;
  if (deal.signingProvider === "documenso") {
    const cfg = documensoConfig();
    return cfg ? (await getEnvelopeStatus(cfg, deal.libresignUuid)).signed : false;
  }
  const cfg = libreSignConfig();
  return cfg ? (await getSignatureStatus(cfg, deal.libresignUuid)).signed : false;
}

export async function downloadSignedPacket(
  deal: SigningDeal,
): Promise<{ ok: true; bytes: Uint8Array } | { ok: false; error: string }> {
  if (!deal.libresignUuid) return { ok: false, error: `${deal.signingProvider}_not_configured` };
  if (deal.signingProvider === "documenso") {
    const cfg = documensoConfig();
    return cfg ? downloadSignedEnvelope(cfg, deal.libresignUuid) : { ok: false, error: "documenso_not_configured" };
  }
  const cfg = libreSignConfig();
  return cfg ? downloadSignedPdf(cfg, deal.libresignUuid) : { ok: false, error: "libresign_not_configured" };
}
