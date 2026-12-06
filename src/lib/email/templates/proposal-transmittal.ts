import { field, greet, val, type EmailTemplate } from "@/lib/email/templates/types";

export const PROPOSAL_TRANSMITTAL: EmailTemplate = {
  id: "proposal-transmittal",
  title: "Proposal and quote transmittal",
  description: "Sends a proposal or quote with the terms summary, expiration and portal / payment links.",
  trigger: "n8n / CRM-FYNYGRYF when a quote is issued (POST /api/email/render)",
  fields: [
    field("contact-name", "Recipient first name", true),
    field("company", "Client legal name", true),
    field("quote-id", "Quote or proposal reference", true),
    field("plan-codes", "Plan codes quoted, comma-separated", true),
    field("valid-until", "Expiration date of the quote", true),
    field("portal-url", "Portal link to review and sign (https)", true),
    field("checkout-url", "Stripe Checkout link (https)"),
    field("term-summary", "One-line term, e.g. 12 months, billed yearly"),
  ],
  build: (f, k) => ({
    subject: `${k.display} quote ${val(f, "quote-id")} for ${val(f, "company")}`,
    preheader: `Valid until ${val(f, "valid-until")}.`,
    title: "Your quote",
    blocks: [
      { kind: "p", text: greet(f) },
      { kind: "p", text: `Your proposal and Quote and Order Form for ${val(f, "company")} are ready in the portal.` },
      { kind: "rows", rows: [
        ["Quote", val(f, "quote-id")],
        ["Plans", val(f, "plan-codes")],
        ["Term", val(f, "term-summary", "As stated on the Order Form")],
        ["Valid until", val(f, "valid-until")],
      ] },
      { kind: "figure", figure: "14", label: "Days valid", text: `This quote is valid until ${val(f, "valid-until")}. Unsigned after that date, it lapses and a new one is issued.` },
      { kind: "h", text: "Terms summary" },
      { kind: "list", items: [
        "Governed by the CIVITAS GROUP LLC Master Services Agreement Version 2.6 and the schedules the plan attaches",
        "Fees are set by the Pricing Schedule Version 2026.1 and the Order Form",
        "Sales tax, VAT and GST are calculated by Stripe Tax and added at checkout or on the invoice",
        "Pay by card or ACH through Stripe, or by ACH or wire to Mercury against the invoice",
        "Unsigned after the validity date, the quote lapses and a new one is issued",
      ] },
      { kind: "button", label: "Review and sign", href: val(f, "portal-url") },
      ...(val(f, "checkout-url") ? [{ kind: "button" as const, label: "Pay by card or ACH", href: val(f, "checkout-url") }] : []),
    ],
  }),
};
