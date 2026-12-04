import { field, greet, val, type EmailTemplate } from "@/lib/email/templates/types";

const METHOD: Record<string, string> = { card: "Card (Stripe)", ach: "ACH debit (Stripe)", "bank-transfer": "Bank transfer (Stripe)", wire: "Wire or ACH credit (Mercury)" };
const row = (label: string, v: string): [string, string][] => (v ? [[label, v]] : []);

/** Receipt once a payment clears: Stripe invoice.paid, or a Mercury wire reconciled by n8n. */
export const PAYMENT_SETTLED: EmailTemplate = {
  id: "payment-settled",
  title: "Payment settled and tax receipt",
  description: "Receipt when an invoice is paid: Stripe card, ACH or bank transfer, or a Mercury wire reconciled by reference.",
  trigger: "Connect Stripe webhook invoice.paid (payment_settled); n8n for Mercury wire reconciliation",
  fields: [
    field("contact-name", "Recipient first name", true),
    field("company", "Client legal name", true),
    field("reference", "Deal id or payment reference", true),
    field("amount-paid", "Formatted amount paid, e.g. USD 4,000.00", true),
    field("invoice-id", "Invoice number"),
    field("tax", "Formatted tax included, e.g. USD 320.00"),
    field("method", "card | ach | bank-transfer | wire"),
    field("paid-at", "When the payment cleared"),
    field("period", "Service period the invoice covers"),
    field("receipt-url", "Stripe receipt or paid invoice (https)"),
  ],
  build: (f, k) => {
    const method = val(f, "method");
    return {
      subject: `${k.display}: payment received from ${val(f, "company")}`,
      preheader: `Receipt for ${val(f, "amount-paid")}.`,
      title: "Payment received",
      blocks: [
        { kind: "p", text: greet(f) },
        { kind: "p", text: "Thank you. Your payment has cleared and is recorded against the invoice below. Keep this email as your receipt." },
        { kind: "rows", rows: [
          ...row("Invoice", val(f, "invoice-id")), ["Amount paid", val(f, "amount-paid")], ...row("Tax included", val(f, "tax")),
          ...row("Method", METHOD[method] ?? method), ...row("Paid", val(f, "paid-at")), ...row("Period", val(f, "period")), ["Reference", val(f, "reference")],
        ] },
        ...(method === "wire" ? [{ kind: "note" as const, text: "Wires are reconciled by the reference on the payment memo; Mercury reported these funds cleared." }] : []),
        ...(val(f, "receipt-url") ? [{ kind: "button" as const, label: "View the receipt", href: val(f, "receipt-url") }] : []),
        { kind: "note", text: "Tax is calculated by Stripe Tax from your billing address and shown on the invoice." },
      ],
    };
  },
};

/** MSA 4.4: at least 10 days' notice before suspension of an account 30 days or more overdue. */
export const SUSPENSION_NOTICE: EmailTemplate = {
  id: "suspension-notice",
  title: "Overdue invoice and suspension notice",
  description: "Notice that an invoice is overdue and Services may be suspended after the notice period (MSA 4.4). Suspension is non-destructive.",
  trigger: "Connect Stripe webhook invoice.overdue (invoice_overdue)",
  fields: [
    field("contact-name", "Recipient first name", true),
    field("company", "Client legal name", true),
    field("reference", "Deal id", true),
    field("invoice-id", "Invoice number"),
    field("amount-due", "Formatted amount due"),
    field("due-date", "Original due date"),
    field("suspend-after", "Earliest suspension date (at least 10 days after this notice)"),
    field("invoice-url", "Hosted invoice to pay (https)"),
  ],
  build: (f, k) => ({
    subject: `${k.display}: invoice overdue for ${val(f, "company")}`,
    preheader: "Your invoice is overdue. Pay it to avoid a suspension.",
    title: "Invoice overdue",
    blocks: [
      { kind: "p", text: greet(f) },
      { kind: "p", text: "Your invoice below is past due. Under section 4.4 of the Master Services Agreement, CIVITAS may suspend the Services on an account 30 days or more overdue, after at least 10 days' notice. This email is that notice." },
      { kind: "rows", rows: [...row("Invoice", val(f, "invoice-id")), ...row("Amount due", val(f, "amount-due")), ...row("Due", val(f, "due-date")), ...row("Suspension from", val(f, "suspend-after")), ["Reference", val(f, "reference")]] },
      { kind: "h", text: "What a suspension does" },
      { kind: "list", items: [
        "New requests are paused until the invoice is paid.",
        "No Record, vault content or configuration is deleted or altered.",
        "Service resumes when the invoice is paid in full.",
      ] },
      ...(val(f, "invoice-url") ? [{ kind: "button" as const, label: "Pay the invoice", href: val(f, "invoice-url") }] : []),
      { kind: "note", text: "Already paid, or paying by wire? Reply with the payment reference and we will reconcile it." },
    ],
  }),
};

/** Schedule A 5.1: export on request made within 90 days after termination. */
export const EXPORT_WINDOW: EmailTemplate = {
  id: "export-window",
  title: "Service ended and export window",
  description: "Confirms the subscription ended and opens the 90-day export window (Schedule A 5.1); Records stay under their retention lock.",
  trigger: "Connect Stripe webhook customer.subscription.deleted (subscription_ended)",
  fields: [
    field("contact-name", "Recipient first name", true),
    field("company", "Client legal name", true),
    field("reference", "Deal id", true),
    field("ended-at", "When the subscription ended", true),
    field("export-until", "Last day to request an export (90 days after termination)", true),
    field("export-url", "Where to request the export (https)"),
  ],
  build: (f, k) => ({
    subject: `${k.display}: your service has ended; export open until ${val(f, "export-until")}`,
    preheader: "Request your Records export within 90 days.",
    title: "Export window open",
    blocks: [
      { kind: "p", text: greet(f) },
      { kind: "p", text: `Your ${k.display} subscription ended on ${val(f, "ended-at")}. Under Schedule A section 5.1 you may request an export of your Records and chain-of-custody logs, in the Schedule E format, until ${val(f, "export-until")}.` },
      { kind: "figure", figure: "90", label: "Days to export", text: `Request your export by ${val(f, "export-until")}. Your vault is not deleted when the service ends.` },
      { kind: "rows", rows: [["Ended", val(f, "ended-at")], ["Export until", val(f, "export-until")], ["Reference", val(f, "reference")]] },
      { kind: "list", items: [
        "Your vault is not deleted when the service ends.",
        "Records stay under their retention lock until each Retention Period ends, even after export (Schedule A 5.2).",
      ] },
      ...(val(f, "export-url") ? [{ kind: "button" as const, label: "Request the export", href: val(f, "export-url") }] : []),
    ],
  }),
};

/** Schedule A 4.2–4.4: warning and suspension thresholds are set by the Pricing Schedule. */
export const USAGE_THRESHOLD: EmailTemplate = {
  id: "usage-threshold",
  title: "Usage threshold alert",
  description: "Warning when metered usage reaches the warning threshold, and notice when it reaches the suspension threshold (Schedule A 4.2–4.4). Driven by Stripe billing alerts.",
  trigger: "Connect Stripe webhook billing.alert.triggered (usage_threshold)",
  fields: [
    field("contact-name", "Recipient first name", true),
    field("company", "Client legal name", true),
    field("level", "warning | suspension", true),
    field("meter", "What is metered, e.g. record requests or tokens", true),
    field("usage", "Usage so far in the period"),
    field("threshold", "Threshold reached, e.g. 80% of included usage"),
    field("portal-url", "Usage page in the client portal (https)"),
  ],
  build: (f, k) => {
    const suspension = val(f, "level") === "suspension";
    return {
      subject: `${k.display}: ${val(f, "meter")} ${suspension ? "at the suspension threshold" : "approaching your plan limit"}`,
      preheader: suspension ? "Usage is at the suspension threshold." : "Usage reached the warning threshold.",
      title: suspension ? "Usage at the suspension threshold" : "Usage warning",
      blocks: [
        { kind: "p", text: greet(f) },
        { kind: "p", text: suspension
          ? `${val(f, "company")}'s ${val(f, "meter")} reached the suspension threshold in the Pricing Schedule. If usage stays above it for the grace period stated there, the Services may enter usage suspension (Schedule A 4.3).`
          : `${val(f, "company")}'s ${val(f, "meter")} reached the warning threshold in the Pricing Schedule for this billing period (Schedule A 4.2).` },
        { kind: "rows", rows: [["Meter", val(f, "meter")], ...row("Usage", val(f, "usage")), ...row("Threshold", val(f, "threshold"))] },
        ...(suspension ? [{ kind: "list" as const, items: [
          "Usage suspension is non-destructive: new requests are queued or refused; no Record, vault content or configuration is deleted or altered.",
          "Service resumes when you upgrade your plan, pay the overage invoiced, or usage falls below the threshold (Schedule A 4.4).",
        ] }] : [{ kind: "p" as const, text: "Nothing changes yet. Upgrade your plan or review usage to stay within it." }]),
        ...(val(f, "portal-url") ? [{ kind: "button" as const, label: "Review usage", href: val(f, "portal-url") }] : []),
      ],
    };
  },
};
