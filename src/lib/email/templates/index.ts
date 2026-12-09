/**
 * Lifecycle email templates (docs: brand-center docs/collateral-suite.md).
 * renderEmail() is the only entry point: Connect calls it for the access and invoice
 * webhooks, and n8n reaches it through POST /api/email/render.
 */
import { EMAIL_BRANDS, EMAIL_BRAND_KITS, FONT_STACK, isEmailBrand, type EmailBrand } from "@/lib/email/brands";
import { renderLayout } from "@/lib/email/layout";
import { TRACKING_HEADER_NAME, UNASSIGNED, slugify, trackingHeader } from "@/lib/email/tracking";
import { ACCOUNT_INVITE, ACCOUNT_READY, ACCOUNT_RESET, ACCOUNT_VERIFY } from "@/lib/email/templates/account";
import { INQUIRY_ACK } from "@/lib/email/templates/inquiry-ack";
import { EXPORT_WINDOW, PAYMENT_SETTLED, SUSPENSION_NOTICE, USAGE_THRESHOLD } from "@/lib/email/templates/lifecycle";
import { NUDGE_MILESTONE, NUDGE_RENEWAL, NUDGE_SIGNATURE } from "@/lib/email/templates/nudge";
import { PAYMENT_CONFIRMATION } from "@/lib/email/templates/payment-confirmation";
import { PROPOSAL_TRANSMITTAL } from "@/lib/email/templates/proposal-transmittal";
import { REGISTRY_INVOICE, REGISTRY_KEY_READY, REGISTRY_OVERDUE, REGISTRY_TRIAL_VERIFY } from "@/lib/email/templates/registry";
import { field, type EmailTemplate, type Fields } from "@/lib/email/templates/types";
import { BRIEFING_FORWARD, SIGNATURE_COMPLETED, SIGNATURE_REQUEST, WIRE_INTAKE } from "@/lib/email/templates/transactional";
import { SANDBOX_VERIFY } from "@/lib/email/templates/sandbox";
import { WELCOME_PACKET } from "@/lib/email/templates/welcome-packet";

export type { EmailTemplate, Fields } from "@/lib/email/templates/types";

export const EMAIL_TEMPLATES: readonly EmailTemplate[] = [
  INQUIRY_ACK, PROPOSAL_TRANSMITTAL, WELCOME_PACKET, NUDGE_SIGNATURE, NUDGE_MILESTONE, NUDGE_RENEWAL, PAYMENT_CONFIRMATION,
  PAYMENT_SETTLED, SUSPENSION_NOTICE, EXPORT_WINDOW, USAGE_THRESHOLD, REGISTRY_KEY_READY, REGISTRY_OVERDUE, REGISTRY_TRIAL_VERIFY, REGISTRY_INVOICE,
  ACCOUNT_VERIFY, ACCOUNT_RESET, ACCOUNT_INVITE, ACCOUNT_READY, SIGNATURE_REQUEST, SIGNATURE_COMPLETED, WIRE_INTAKE, BRIEFING_FORWARD,
  SANDBOX_VERIFY,
];

/** Tracking fields every template accepts; missing ones print as "unassigned". */
export const TRACKING_FIELDS = [
  field("crm-deal-id", "CRM-FYNYGRYF deal id"),
  field("simbio-ref", "SIMBIOpms project reference"),
  field("client-slug", "Client slug; the vault bucket is <client-slug>-vlt unless vault-bucket is given"),
  field("vault-bucket", "Provisioned R2 vault bucket; overrides <client-slug>-vlt in the tracking header"),
];

export const templateById = (id: string) => EMAIL_TEMPLATES.find((t) => t.id === id) ?? null;

export class EmailFieldError extends Error {
  constructor(readonly missing: string[]) {
    super(`missing merge fields: ${missing.join(", ")}`);
  }
}

export interface EmailPayload {
  template: string;
  brand: EmailBrand;
  subject: string;
  html: string;
  text: string;
  tracking: string;
  headers: Record<string, string>;
}

export function renderEmail(templateId: string, brand: EmailBrand, fields: Fields): EmailPayload {
  const t = templateById(templateId);
  if (!t) throw new Error(`unknown email template: ${templateId}`);
  const missing = t.fields.filter((f) => f.required && !(fields[f.name] ?? "").trim()).map((f) => f.name);
  if (missing.length) throw new EmailFieldError(missing);
  const kit = EMAIL_BRAND_KITS[brand];
  const tracking = trackingHeader({
    crmDealId: (fields["crm-deal-id"] ?? "").trim() || UNASSIGNED,
    simbioRef: (fields["simbio-ref"] ?? "").trim() || UNASSIGNED,
    clientSlug: (fields["client-slug"] ?? "").trim() || slugify(fields.company ?? "") || UNASSIGNED,
    brand,
    doctype: t.id,
    vaultBucket: fields["vault-bucket"],
  });
  const out = renderLayout(kit, t.build(fields, kit), tracking);
  return { template: t.id, brand, ...out, tracking, headers: { [TRACKING_HEADER_NAME]: tracking } };
}

export const parseBrand = (v: unknown, fallback: EmailBrand = "rtfct"): EmailBrand => (isEmailBrand(v) ? v : fallback);

/** Webhook payloads that carry a rendered email under `email`. */
export const EMAIL_WEBHOOKS = [
  { event: "access_ready", env: "RTFCT_ACCESS_WEBHOOK_URL", template: "welcome-packet", path: "email" },
  { event: "invoice_created", env: "RTFCT_NOTIFY_WEBHOOK_URL", template: "payment-confirmation", path: "email" },
  { event: "enterprise_invoice_request", env: "CIVITAS_N8N_INVOICE_WEBHOOK_URL", template: "payment-confirmation", path: "email" },
  { event: "payment_settled", env: "RTFCT_NOTIFY_WEBHOOK_URL", template: "payment-settled", path: "email" },
  { event: "invoice_overdue", env: "RTFCT_NOTIFY_WEBHOOK_URL", template: "suspension-notice", path: "email" },
  { event: "subscription_ended", env: "RTFCT_NOTIFY_WEBHOOK_URL", template: "export-window", path: "email" },
  { event: "usage_threshold", env: "RTFCT_NOTIFY_WEBHOOK_URL", template: "usage-threshold", path: "email" },
];

/** The JSON manifest n8n reads (GET /api/email/manifest; committed as manifest.json). */
export function buildManifest() {
  return {
    version: 1,
    source: "fynygryfgroup-cell/rtfct-connect src/lib/email/templates",
    typeface: FONT_STACK,
    trackingHeader: { name: TRACKING_HEADER_NAME, format: "FYN-TRK/1 · CRM <crm-deal-id> · SPMS <simbio-ref> · VLT <client-slug>-vlt/08-VLT · <brand>/<template> · <check>" },
    endpoints: {
      manifest: "GET /api/email/manifest",
      render: "POST /api/email/render (Authorization: Bearer BEARER_TOKEN) {template, brand, fields} -> {subject, html, text, tracking, headers}",
    },
    brands: EMAIL_BRANDS.map((b) => ({ slug: b, display: EMAIL_BRAND_KITS[b].display, site: EMAIL_BRAND_KITS[b].site, ...(EMAIL_BRAND_KITS[b].standIn ? { standIn: EMAIL_BRAND_KITS[b].standIn } : {}) })),
    trackingFields: TRACKING_FIELDS,
    webhooks: EMAIL_WEBHOOKS,
    templates: EMAIL_TEMPLATES.map((t) => ({ id: t.id, title: t.title, description: t.description, trigger: t.trigger, fields: t.fields, ...(t.sequence ? { sequence: t.sequence } : {}) })),
  };
}
