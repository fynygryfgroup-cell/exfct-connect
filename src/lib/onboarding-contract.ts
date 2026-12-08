/**
 * Assembles the customer-specific signing package: a per-deal Order Form, the
 * canonical CIVITAS GROUP LLC MSA v2.6 text and the deal's legal schedules, rendered to a single
 * PDF for LibreSign. The MSA text is authoritative and must not be edited
 * here (see msa-v26-master.ts); only the Order Form is generated per deal.
 */
import { MSA_V26_MASTER_TEXT_EXCERPT } from "@/lib/legal/msa-v26-master";
import {
  PRICING_SCHEDULE_NAME,
  scheduleById,
  selectSchedules,
  STANDARD_RETENTION_DAYS,
  type ScheduleId,
} from "@/lib/legal";
import { resolveOnboardingPlan } from "@/lib/onboarding-plans";
import { stripeConfigured } from "@/lib/stripe";
import { renderSignablePdf, renderTextPdfBase64, type PdfFonts, type SignatureBox } from "@/lib/pdf";
import { EXFCT_STOREFRONT } from "@/lib/storefront";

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
  /** Order-configurator selections that pull riders into the packet. */
  options?: DealOptions;
  createdAt: string;
}

export interface DealOptions {
  bundle?: boolean;
  forensic?: boolean;
  dedicatedInfra?: boolean;
  retentionDays?: number;
  /** Sovereign White Label sold to a channel partner: attaches the reseller agreement. */
  reseller?: boolean;
}

export function parseDealOptions(raw: unknown): DealOptions {
  const o = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const days = typeof o.retentionDays === "number" && Number.isInteger(o.retentionDays) ? o.retentionDays : STANDARD_RETENTION_DAYS;
  return {
    bundle: o.bundle === true,
    forensic: o.forensic === true,
    dedicatedInfra: o.dedicatedInfra === true,
    reseller: o.reseller === true,
    retentionDays: Math.min(Math.max(days, STANDARD_RETENTION_DAYS), 36500),
  };
}

/** Schedules this deal's packet carries (MSA v2.6 + A + E + F always). */
export function schedulesForDeal(input: Pick<OrderFormInput, "planCode" | "interval" | "addons" | "options">): ScheduleId[] {
  const plan = resolveOnboardingPlan(input.planCode);
  const options = input.options ?? {};
  return selectSchedules({
    interceptor: Boolean(plan?.interceptor),
    tribunal: Boolean(plan?.tribunalIncluded) || (input.addons ?? []).some((a) => a.code.startsWith("tribunal-")),
    annualOrBundle: input.interval === "yearly" || Boolean(options.bundle),
    forensic: Boolean(options.forensic) || plan?.base === "forensic",
    dedicatedInfra: Boolean(options.dedicatedInfra) || plan?.connectTierId === "dedicated_substrate",
    retentionDays: options.retentionDays ?? STANDARD_RETENTION_DAYS,
    reseller: Boolean(plan?.whiteLabel) && Boolean(options.reseller),
  });
}

function formatUsd(cents: number): string {
  const dollars = Math.round(cents) / 100;
  return `$${dollars.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function buildOrderFormText(input: OrderFormInput): string {
  const cadence = input.interval === "yearly" ? "per year (annual)" : "per month";
  const lines = [
    `${EXFCT_STOREFRONT.entity.legalName} — ${EXFCT_STOREFRONT.brandName} ORDER FORM`,
    "",
    "This Order Form is issued under and governed by the CIVITAS GROUP LLC Master",
    "Services Agreement v2.6 (the \"Agreement\") reproduced in full below. By",
    "signing, the Client agrees to both this Order Form and the Agreement.",
    "",
    `Order reference: ${input.dealId}`,
    `Issued (UTC): ${input.createdAt}`,
    "",
    "PARTIES",
    `  Provider: ${EXFCT_STOREFRONT.entity.legalName}, ${EXFCT_STOREFRONT.entity.address}`,
    `  Client:   ${input.company}`,
    `  Signatory: ${input.contactName} <${input.contactEmail}>`,
    "",
    "SUBSCRIPTION",
    `  Plan:     ${input.planName} (${input.planCode})`,
    `  Fees:     ${formatUsd(input.amountCents)} ${cadence}`,
    ...(input.addons ?? []).flatMap((a) => [
      `  Add-on:   ${a.name} (${a.code})`,
      `            ${formatUsd(a.amountCents)} ${cadence}, billed on the same invoice as the plan`,
    ]),
    `  Term:     36-month relationship; billed via monthly invoice with wire`,
    "            instructions unless otherwise agreed in writing.",
    `  White-label distribution: ${input.whiteLabel ? "Yes" : "No"}`,
    "",
    "BILLING",
    "  Invoicing is performed by CIVITAS GROUP LLC via Stripe. Fees are invoiced in",
    "  advance per §4.2 of the Agreement; invoices are due net thirty (30) days.",
    ...(stripeConfigured()
      ? [
          "  The first invoice may be paid by card or ACH debit through Stripe, or by",
          "  wire or ACH credit against the invoice. Provisioning begins once the first",
          "  payment is received.",
        ]
      : ["  No card processor is used; payment is by wire or ACH against the invoice."]),
    `  Fees are those set for the plan above in the ${PRICING_SCHEDULE_NAME}.`,
    "",
    "SCHEDULES INCORPORATED",
    ...schedulesForDeal(input).map((id) => `  ${scheduleById(id)?.title ?? id}`),
    "",
    "SIGNATURE",
    "  Execution of this document constitutes the last signature contemplated by",
    "  the Agreement's \"Effective Date\" definition. Provisioning of the EXFCT",
    "  Substrate begins only after this Order Form and the Agreement are signed.",
    "",
    "----------------------------------------------------------------------------",
    "MASTER SERVICES AGREEMENT (v2.6) — full text follows",
    "----------------------------------------------------------------------------",
    "",
  ];
  return lines.join("\n");
}

export interface PacketDocument {
  id: string;
  title: string;
  text: string;
}

/** The packet as separate documents for review, in the order they appear in the signing PDF. */
export function packetDocuments(orderFormText: string, schedules: readonly string[]): PacketDocument[] {
  return [
    { id: "order-form", title: "Order Form", text: orderFormText.replace(/\n-{20,}\nMASTER SERVICES AGREEMENT[^\n]*\n-{20,}\s*$/, "").trimEnd() },
    { id: "msa-v26", title: "Master Services Agreement v2.6", text: MSA_V26_MASTER_TEXT_EXCERPT },
    ...schedules.flatMap((id) => {
      const schedule = scheduleById(id);
      return schedule ? [{ id, title: schedule.title, text: schedule.text }] : [];
    }),
  ];
}

/** Order Form + MSA v2.6 + every selected schedule, in packet order. */
export function buildPacketText(input: OrderFormInput): { text: string; schedules: ScheduleId[] } {
  const schedules = schedulesForDeal(input);
  const parts = [buildOrderFormText(input), MSA_V26_MASTER_TEXT_EXCERPT];
  for (const id of schedules) {
    const schedule = scheduleById(id);
    if (schedule) parts.push(["", "-".repeat(76), schedule.title.toUpperCase(), "-".repeat(76), "", schedule.text].join("\n"));
  }
  return { text: parts.join("\n"), schedules };
}

/** Full signing-package text, rendered to a base64 PDF. */
export function buildContractPdfBase64(input: OrderFormInput, fonts: PdfFonts): Promise<string> {
  return renderTextPdfBase64(buildPacketText(input).text, fonts);
}

/** Signing package with a client signature block and the box the signer signs in. */
export function buildSignableContractPdf(
  input: OrderFormInput,
  fonts: PdfFonts,
): Promise<{ pdfBase64: string; signatureBox: SignatureBox; schedules: ScheduleId[] }> {
  const { text, schedules } = buildPacketText(input);
  return renderSignablePdf(text, fonts, `CLIENT SIGNATURE - ${input.contactName}, ${input.company}`).then((pdf) => ({
    ...pdf,
    schedules,
  }));
}
