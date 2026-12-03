import { field, greet, val, type EmailTemplate } from "@/lib/email/templates/types";

const METHOD: Record<string, string> = { card: "Card (Stripe)", ach: "ACH debit (Stripe)", wire: "Wire or ACH credit (Mercury)" };

export const PAYMENT_CONFIRMATION: EmailTemplate = {
  id: "payment-confirmation",
  title: "Invoice and payment confirmation",
  description: "Invoice issued (both rails) or payment received: Stripe card / ACH, or Mercury wire reconciled by reference.",
  trigger: "Connect notifyInvoiceCreated (invoice_created) and the enterprise invoice request (CIVITAS_N8N_INVOICE_WEBHOOK_URL); receipts are payment-settled",
  fields: [
    field("contact-name", "Recipient first name", true),
    field("company", "Client legal name", true),
    field("status", "invoice-issued | payment-received", true),
    field("reference", "Payment reference to quote on a wire (the deal id)", true),
    field("plan-name", "Plan name"),
    field("plan-code", "Plan code"),
    field("amount", "Formatted amount, e.g. USD 4,000.00"),
    field("invoice-id", "Invoice number"),
    field("invoice-url", "Hosted invoice link (https)"),
    field("checkout-url", "Stripe payment link (https)"),
    field("method", "card | ach | wire (payment-received only)"),
    field("received-at", "When funds were received or cleared"),
    field("mercury-beneficiary", "Wire beneficiary"),
    field("mercury-routing", "ABA routing number"),
    field("mercury-account", "Account number"),
    field("mercury-swift", "SWIFT code"),
  ],
  build: (f, k) => {
    const received = val(f, "status") === "payment-received";
    const wire = [
      ["Beneficiary", val(f, "mercury-beneficiary")],
      ["Routing", val(f, "mercury-routing")],
      ["Account", val(f, "mercury-account")],
      ["SWIFT", val(f, "mercury-swift")],
    ].filter(([, v]) => v) as [string, string][];
    const summary: [string, string][] = [
      ...(val(f, "invoice-id") ? [["Invoice", val(f, "invoice-id")] as [string, string]] : []),
      ...(val(f, "plan-name") ? [["Plan", `${val(f, "plan-name")}${val(f, "plan-code") ? ` (${val(f, "plan-code")})` : ""}`] as [string, string]] : []),
      ...(val(f, "amount") ? [["Amount", val(f, "amount")] as [string, string]] : []),
      ["Reference", val(f, "reference")],
    ];
    if (received) {
      const method = val(f, "method");
      return {
        subject: `${k.display}: payment received for ${val(f, "company")}`,
        preheader: "Thank you. Your payment is recorded.",
        title: "Payment received",
        blocks: [
          { kind: "p", text: greet(f) },
          { kind: "p", text: "Thank you. Your payment is recorded against the invoice below." },
          { kind: "rows", rows: [...summary, ["Method", METHOD[method] ?? method], ...(val(f, "received-at") ? [["Received", val(f, "received-at")] as [string, string]] : [])] },
          ...(method === "wire" ? [{ kind: "note" as const, text: "Wires are reconciled by the reference on the payment memo; this confirms Mercury reported the funds cleared." }] : []),
          ...(val(f, "invoice-url") ? [{ kind: "button" as const, label: "View the invoice", href: val(f, "invoice-url") }] : []),
        ],
      };
    }
    return {
      subject: `${k.display}: invoice for ${val(f, "company")}`,
      preheader: "Your invoice and how to pay it.",
      title: "Invoice issued",
      blocks: [
        { kind: "p", text: greet(f) },
        { kind: "p", text: "Your invoice is issued. Provisioning begins once the first payment is received." },
        { kind: "rows", rows: summary },
        { kind: "h", text: "Pay by card or ACH" },
        { kind: "p", text: val(f, "checkout-url") || val(f, "invoice-url")
          ? "Pay through Stripe. Stripe Tax adds sales tax, VAT or GST from your billing address."
          : "Pay the Stripe invoice by card or ACH from its payment link. If it has not reached you, reply to this email. Stripe Tax adds sales tax, VAT or GST from your billing address." },
        ...(val(f, "checkout-url") || val(f, "invoice-url") ? [{ kind: "button" as const, label: "Pay the invoice", href: val(f, "checkout-url") || val(f, "invoice-url") }] : []),
        { kind: "h", text: "Pay by wire or ACH credit" },
        ...(wire.length
          ? [{ kind: "rows" as const, rows: [...wire, ["Memo", val(f, "reference")] as [string, string]] }]
          : [{ kind: "p" as const, text: "Mercury wire instructions are printed on the invoice." }]),
        { kind: "note", text: `Quote reference ${val(f, "reference")} on the payment memo so the wire reconciles to this invoice.` },
      ],
    };
  },
};
