import { renderEmail, type EmailPayload } from "@/lib/email/templates";
import type { EmailBrand } from "@/lib/email/brands";
import { slugify } from "@/lib/email/tracking";
import { recordFunnelEvent } from "@/lib/funnel";

export type InvoiceNotificationInput = {
  dealId: string;
  company: string;
  planCode: string;
  planName: string;
  amountCents: number;
  contactEmail: string;
  contactName?: string | undefined;
  brand?: EmailBrand | undefined;
};

/** Mercury wire instructions for the invoice email, when configured; otherwise the email points to the invoice. */
function mercuryFields(): Record<string, string> {
  const env = (k: string) => process.env[k]?.trim() ?? "";
  return {
    "mercury-beneficiary": env("MERCURY_BENEFICIARY"),
    "mercury-routing": env("MERCURY_ROUTING"),
    "mercury-account": env("MERCURY_ACCOUNT"),
    "mercury-swift": env("MERCURY_SWIFT"),
  };
}

/** Rendered payment-confirmation (invoice-issued) for the invoice webhooks. Never throws. */
export function invoiceEmail(input: {
  dealId: string;
  company: string;
  contactName?: string | undefined;
  planName?: string | undefined;
  planCode?: string | undefined;
  amount?: string | undefined;
  brand?: EmailBrand | undefined;
}): EmailPayload | null {
  try {
    return renderEmail("payment-confirmation", input.brand ?? "rtfct", {
      "contact-name": input.contactName?.trim() || input.company,
      company: input.company,
      status: "invoice-issued",
      reference: input.dealId,
      "plan-name": input.planName ?? "",
      "plan-code": input.planCode ?? "",
      amount: input.amount ?? "",
      "crm-deal-id": input.dealId,
      "client-slug": slugify(input.company),
      ...mercuryFields(),
    });
  } catch {
    return null;
  }
}

function amountUsd(amountCents: number): string {
  return (amountCents / 100).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

/** Records the invoice for n8n and CRM; the customer email is sent on Stripe invoice.finalized (mailInvoiceIssued) so it carries the payment link. */
export async function notifyInvoiceCreated(input: InvoiceNotificationInput): Promise<void> {
  const baseEvent = {
    dealId: input.dealId,
    planCode: input.planCode,
    company: input.company,
    contactEmail: input.contactEmail,
    amountCents: input.amountCents,
  };
  const webhookUrl = process.env.RTFCT_NOTIFY_WEBHOOK_URL?.trim();
  if (!webhookUrl) {
    await recordFunnelEvent({
      ...baseEvent,
      kind: "notify_skipped",
      detail: { reason: "not_configured" },
    });
    return;
  }

  const headers: Record<string, string> = { "content-type": "application/json" };
  const secret = process.env.RTFCT_NOTIFY_WEBHOOK_SECRET?.trim();
  if (secret) headers.authorization = `Bearer ${secret}`;
  const at = new Date().toISOString();
  const body = {
    event: "invoice_created",
    deal_id: input.dealId,
    company: input.company,
    plan_code: input.planCode,
    plan_name: input.planName,
    amount_usd: amountUsd(input.amountCents),
    amount_cents: input.amountCents,
    contact_email: input.contactEmail,
    at,
  };

  try {
    const response = await fetch(webhookUrl, {
      method: "POST",
      headers,
      body: JSON.stringify(body),
    });
    if (response.ok) {
      await recordFunnelEvent({ ...baseEvent, kind: "notify_sent", detail: { status: response.status } });
      return;
    }
    await recordFunnelEvent({
      ...baseEvent,
      kind: "notify_failed",
      detail: { status: response.status },
    });
  } catch {
    await recordFunnelEvent({
      ...baseEvent,
      kind: "notify_failed",
      detail: { status: 0 },
    });
  }
}

export type AccessNotificationInput = {
  dealId: string;
  company: string;
  contactName: string;
  contactEmail: string;
  planCode: string;
  amountCents: number;
  tenantId: string;
  accessUrl: string;
  /** Portal sign-up link for the signer's email. */
  portalUrl?: string | undefined;
  expiresAt: string;
  /** Vault bucket the provisioner reported; null while it is still provisioning. */
  vaultBucket?: string | null | undefined;
  brand?: EmailBrand | undefined;
};

/** Rendered Trust-First welcome packet for the access_ready webhook. Never throws. */
export function welcomeEmail(input: AccessNotificationInput): EmailPayload | null {
  const brand = input.brand ?? "rtfct";
  try {
    return renderEmail("welcome-packet", brand, {
      "contact-name": input.contactName?.trim() || input.company,
      company: input.company,
      "access-url": input.accessUrl,
      ...(input.portalUrl ? { "portal-url": input.portalUrl } : {}),
      "expires-at": input.expiresAt,
      "tenant-id": input.tenantId,
      "vault-bucket": input.vaultBucket ?? "",
      "vault-status": input.vaultBucket ? "provisioned" : "pending",
      "crm-deal-id": input.dealId,
      "client-slug": slugify(input.company),
    });
  } catch {
    return null;
  }
}

/** Hands the one-time access link to the mail workflow; the link is never written to funnel events. */
export async function notifyAccessReady(input: AccessNotificationInput): Promise<boolean> {
  const baseEvent = {
    dealId: input.dealId,
    planCode: input.planCode,
    company: input.company,
    contactEmail: input.contactEmail,
    amountCents: input.amountCents,
  };
  const webhookUrl = process.env.RTFCT_ACCESS_WEBHOOK_URL?.trim();
  if (!webhookUrl) {
    await recordFunnelEvent({ ...baseEvent, kind: "access_notify_skipped", detail: { reason: "not_configured" } });
    return false;
  }
  const headers: Record<string, string> = { "content-type": "application/json" };
  const secret = process.env.RTFCT_ACCESS_WEBHOOK_SECRET?.trim() || process.env.BEARER_TOKEN?.trim();
  if (secret) headers.authorization = `Bearer ${secret}`;
  let status = 0;
  try {
    const response = await fetch(webhookUrl, {
      method: "POST",
      headers,
      body: JSON.stringify({
        event: "access_ready",
        deal_id: input.dealId,
        company: input.company,
        contact_name: input.contactName,
        contact_email: input.contactEmail,
        tenant_id: input.tenantId,
        access_url: input.accessUrl,
        expires_at: input.expiresAt,
        at: new Date().toISOString(),
        email: welcomeEmail(input),
      }),
    });
    status = response.status;
  } catch {
    status = 0;
  }
  const ok = status >= 200 && status < 300;
  await recordFunnelEvent({ ...baseEvent, kind: ok ? "access_notify_sent" : "access_notify_failed", detail: { status, tenantId: input.tenantId } });
  return ok;
}

export type LifecycleEvent = "invoice_created" | "payment_settled" | "invoice_overdue" | "subscription_ended" | "usage_threshold";

export type LifecycleNotificationInput = {
  event: LifecycleEvent;
  template: string;
  dealId: string;
  company: string;
  contactName: string;
  contactEmail: string;
  planCode: string;
  fields: Record<string, string>;
  brand?: EmailBrand | undefined;
};

/** Rendered lifecycle email; null when a required field is missing. Never throws. */
export function lifecycleEmail(input: LifecycleNotificationInput): EmailPayload | null {
  try {
    return renderEmail(input.template, input.brand ?? "rtfct", {
      "contact-name": input.contactName?.trim() || input.company,
      company: input.company,
      reference: input.dealId,
      "crm-deal-id": input.dealId,
      "client-slug": slugify(input.company),
      ...input.fields,
    });
  } catch {
    return null;
  }
}

/** Posts a Stripe-driven lifecycle email to the notify webhook (the n8n mail workflow sends it). Never throws. */
export async function notifyLifecycle(input: LifecycleNotificationInput): Promise<boolean> {
  const baseEvent = { dealId: input.dealId, planCode: input.planCode, company: input.company, contactEmail: input.contactEmail, amountCents: 0 };
  const webhookUrl = process.env.RTFCT_NOTIFY_WEBHOOK_URL?.trim();
  if (!webhookUrl) {
    await recordFunnelEvent({ ...baseEvent, kind: `${input.event}_notify_skipped`, detail: { reason: "not_configured" } });
    return false;
  }
  const email = lifecycleEmail(input);
  if (!email) {
    await recordFunnelEvent({ ...baseEvent, kind: `${input.event}_notify_skipped`, detail: { reason: "render_failed" } });
    return false;
  }
  const headers: Record<string, string> = { "content-type": "application/json" };
  const secret = process.env.RTFCT_NOTIFY_WEBHOOK_SECRET?.trim();
  if (secret) headers.authorization = `Bearer ${secret}`;
  let status = 0;
  try {
    const response = await fetch(webhookUrl, {
      method: "POST",
      headers,
      body: JSON.stringify({
        event: input.event,
        deal_id: input.dealId,
        company: input.company,
        contact_email: input.contactEmail,
        plan_code: input.planCode,
        at: new Date().toISOString(),
        email,
      }),
    });
    status = response.status;
  } catch {
    status = 0;
  }
  const ok = status >= 200 && status < 300;
  await recordFunnelEvent({ ...baseEvent, kind: `${input.event}_notify_${ok ? "sent" : "failed"}`, detail: { status } });
  return ok;
}
