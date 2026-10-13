import { recordFunnelEvent } from "@/lib/funnel";

export type InvoiceNotificationInput = {
  dealId: string;
  company: string;
  planCode: string;
  planName: string;
  amountCents: number;
  contactEmail: string;
};

function amountUsd(amountCents: number): string {
  return (amountCents / 100).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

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
  expiresAt: string;
};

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
