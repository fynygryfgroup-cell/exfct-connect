/**
 * Assembles the customer-specific signing package: a per-deal Order Form
 * followed by the canonical CIVITAS GROUP LLC MSA v2.6 text, rendered to a single
 * PDF for LibreSign. The MSA text is authoritative and must not be edited
 * here (see msa-v26-master.ts); only the Order Form is generated per deal.
 */
import { MSA_V26_MASTER_TEXT_EXCERPT } from "@/lib/legal/msa-v26-master";
import { renderSignablePdf, renderTextPdfBase64, type PdfFonts, type SignatureBox } from "@/lib/pdf";

export interface OrderFormInput {
  dealId: string;
  company: string;
  contactName: string;
  contactEmail: string;
  planName: string;
  planCode: string;
  amountCents: number;
  interval: "monthly" | "yearly";
  whiteLabel: boolean;
  /** Separately billed add-ons on the same interval, e.g. TRIBUNAL. */
  addons?: { name: string; code: string; amountCents: number }[];
  createdAt: string;
}

function formatUsd(cents: number): string {
  const dollars = Math.round(cents) / 100;
  return `$${dollars.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function buildOrderFormText(input: OrderFormInput): string {
  const cadence = input.interval === "yearly" ? "per year (annual)" : "per month";
  const lines = [
    "CIVITAS GROUP LLC — RTFCT ORDER FORM",
    "",
    "This Order Form is issued under and governed by the CIVITAS GROUP LLC Master",
    "Services Agreement v2.6 (the \"Agreement\") reproduced in full below. By",
    "signing, the Client agrees to both this Order Form and the Agreement.",
    "",
    `Order reference: ${input.dealId}`,
    `Issued (UTC): ${input.createdAt}`,
    "",
    "PARTIES",
    "  Provider: CIVITAS GROUP LLC, 1501 Tulane Street, Houston, TX 77008",
    `  Client:   ${input.company}`,
    `  Signatory: ${input.contactName} <${input.contactEmail}>`,
    "",
    "SUBSCRIPTION",
    `  Plan:     ${input.planName} (${input.planCode})`,
    `  Fees:     ${formatUsd(input.amountCents)} ${cadence}`,
    ...(input.addons ?? []).flatMap((a) => [
      `  Add-on:   ${a.name} (${a.code})`,
      `            ${formatUsd(a.amountCents)} ${cadence}, billed as a separate subscription`,
    ]),
    `  Term:     36-month relationship; billed via monthly invoice with wire`,
    "            instructions unless otherwise agreed in writing.",
    `  White-label distribution: ${input.whiteLabel ? "Yes" : "No"}`,
    "",
    "BILLING",
    "  Invoicing is performed by CIVITAS GROUP LLC via Lago. Fees are invoiced in",
    "  advance per §4.2 of the Agreement; invoices are due net thirty (30) days.",
    "  No card processor is used; payment is by wire or ACH against the invoice.",
    "",
    "SIGNATURE",
    "  Execution of this document constitutes the last signature contemplated by",
    "  the Agreement's \"Effective Date\" definition. Provisioning of the RTFCT",
    "  Substrate begins only after this Order Form and the Agreement are signed.",
    "",
    "----------------------------------------------------------------------------",
    "MASTER SERVICES AGREEMENT (v2.6) — full text follows",
    "----------------------------------------------------------------------------",
    "",
  ];
  return lines.join("\n");
}

/** Full signing-package text (Order Form + MSA), rendered to a base64 PDF. */
export function buildContractPdfBase64(input: OrderFormInput, fonts: PdfFonts): Promise<string> {
  const text = `${buildOrderFormText(input)}\n${MSA_V26_MASTER_TEXT_EXCERPT}`;
  return renderTextPdfBase64(text, fonts);
}

/** Signing package with a client signature block and the box the signer signs in. */
export function buildSignableContractPdf(
  input: OrderFormInput,
  fonts: PdfFonts,
): Promise<{ pdfBase64: string; signatureBox: SignatureBox }> {
  const text = `${buildOrderFormText(input)}\n${MSA_V26_MASTER_TEXT_EXCERPT}`;
  return renderSignablePdf(text, fonts, `CLIENT SIGNATURE - ${input.contactName}, ${input.company}`);
}
