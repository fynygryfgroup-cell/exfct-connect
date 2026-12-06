import { field, val, type EmailTemplate } from "@/lib/email/templates/types";

const SUPPORT = "Questions: support@regulation-registry.com";

/** Enterprise key pickup once the first Mercury invoice is paid; the link opens the key once. */
export const REGISTRY_KEY_READY: EmailTemplate = {
  id: "registry-key-ready",
  title: "Regulation Registry: Enterprise key ready",
  description: "One-time link to open the Enterprise API key, plus Portal sign-in steps.",
  trigger: "Connect Registry billing run, first Enterprise invoice paid (key_ready)",
  fields: [
    field("company", "Client legal name", true),
    field("invoice-id", "Paid Mercury invoice number", true),
    field("key-link", "One-time Connect link that opens the key (https)", true),
    field("email", "Signer email, used to sign in to the Portal", true),
    field("portal-url", "Client portal base URL", true),
  ],
  build: (f) => ({
    subject: "Your Regulation Registry Enterprise key is ready",
    preheader: `Invoice ${val(f, "invoice-id")} is paid. Open your API key.`,
    title: "Your key is ready",
    blocks: [
      { kind: "p", text: `Invoice ${val(f, "invoice-id")} is paid, and the API key for ${val(f, "company")} is ready.` },
      { kind: "button", label: "Open your API key", href: val(f, "key-link") },
      { kind: "note", text: "The key is shown once, and this link works until it is opened." },
      { kind: "h", text: "Client portal" },
      { kind: "p", text: `Your signed agreement, keys and usage are in the client portal. Sign in with ${val(f, "email")}. First visit: create your account with that address.` },
      { kind: "button", label: "Create your portal account", href: `${val(f, "portal-url")}/account/signup` },
      { kind: "p", text: SUPPORT },
    ],
  }),
};

/** MSA section 5.5 notice for an overdue Mercury invoice. */
export const REGISTRY_OVERDUE: EmailTemplate = {
  id: "registry-overdue",
  title: "Regulation Registry: invoice overdue",
  description: "Dunning notice under MSA section 5.5: read-only and revocation dates if the invoice stays unpaid.",
  trigger: "Connect Registry billing run, invoice past due (overdue_notice)",
  fields: [
    field("invoice-id", "Mercury invoice number", true),
    field("amount", "Formatted amount due", true),
    field("due-date", "Invoice due date", true),
    field("days-overdue", "Days past due", true),
    field("order-id", "Registry order id", true),
    field("read-only-on", "Date keys may be set to read-only", true),
    field("revoke-on", "Date keys may be revoked", true),
  ],
  build: (f) => ({
    subject: `Regulation Registry invoice ${val(f, "invoice-id")} is overdue`,
    preheader: `${val(f, "amount")} was due on ${val(f, "due-date")}.`,
    title: "Invoice overdue",
    blocks: [
      { kind: "rows", rows: [["Invoice", val(f, "invoice-id")], ["Amount", val(f, "amount")], ["Due", val(f, "due-date")], ["Days overdue", val(f, "days-overdue")], ["Order", val(f, "order-id")]] },
      { kind: "p", text: `Under section 5.5 of the Regulation Registry Master Services Agreement, the API keys on this order may be set to read-only on ${val(f, "read-only-on")} and revoked on ${val(f, "revoke-on")} if it stays unpaid. Access is restored when the overdue amount is paid.` },
      { kind: "note", text: "The invoice was emailed by Mercury on behalf of FYNYGRYF GROUP LLC, billing agent for CIVITAS GROUP LLC. If you have already paid, please disregard this notice." },
      { kind: "p", text: SUPPORT },
    ],
  }),
};

/** Self-serve trial: the activation link issues a 30-day Business key once. */
export const REGISTRY_TRIAL_VERIFY: EmailTemplate = {
  id: "registry-trial-verify",
  title: "Regulation Registry: activate trial",
  description: "Email verification for the 30-day trial; opening the link issues the Business key.",
  trigger: "n8n REGISTRY-TRIAL-MAIL, from the regulation-registry.com trial form",
  fields: [field("activate-link", "One-time trial activation link (https)", true)],
  build: (f) => ({
    subject: "ACTIVATE YOUR REGULATION REGISTRY TRIAL",
    preheader: "Activate your 30-day trial. The link works once.",
    title: "Activate your trial",
    blocks: [
      { kind: "p", text: "Activate your 30-day Regulation Registry trial:" },
      { kind: "button", label: "Activate the trial", href: val(f, "activate-link") },
      { kind: "note", text: "The link works once and expires in 24 hours. Opening it issues your Business API key, which is shown once, so keep it somewhere safe." },
      { kind: "p", text: "If you did not ask for a trial, ignore this email." },
    ],
  }),
};

/** Mercury invoice issued: Connect sends this instead of Mercury's own email; the button opens Mercury's pay page. */
export const REGISTRY_INVOICE: EmailTemplate = {
  id: "registry-invoice",
  title: "Regulation Registry: invoice issued",
  description: "Enterprise fee or overage invoice, with the Mercury pay link (ACH debit or bank transfer).",
  trigger: "Connect Registry billing run, invoice created in Mercury (invoice_issued)",
  fields: [
    field("company", "Client legal name", true),
    field("invoice-id", "Mercury invoice number", true),
    field("amount", "Formatted amount due", true),
    field("due-date", "Due date", true),
    field("description", "What the invoice covers"),
    field("pay-url", "Mercury pay page (https)"),
    field("order-id", "Registry order id"),
  ],
  build: (f) => ({
    subject: `Regulation Registry invoice ${val(f, "invoice-id")}`,
    preheader: `${val(f, "amount")} due ${val(f, "due-date")}.`,
    title: "Invoice issued",
    blocks: [
      { kind: "p", text: `Invoice ${val(f, "invoice-id")} for ${val(f, "company")} is issued.` },
      { kind: "rows", rows: [["Invoice", val(f, "invoice-id")], ...(val(f, "description") ? [["For", val(f, "description")] as [string, string]] : []), ["Amount", val(f, "amount")], ["Due", val(f, "due-date")], ...(val(f, "order-id") ? [["Order", val(f, "order-id")] as [string, string]] : [])] },
      ...(val(f, "pay-url") ? [{ kind: "button" as const, label: "View and pay the invoice", href: val(f, "pay-url") }] : []),
      { kind: "note", text: "Pay by ACH debit or bank transfer. Payment is processed by Mercury for FYNYGRYF GROUP LLC, billing agent for CIVITAS GROUP LLC." },
      { kind: "p", text: SUPPORT },
    ],
  }),
};
