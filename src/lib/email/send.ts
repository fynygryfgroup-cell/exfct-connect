import type { EmailBrand } from "@/lib/email/brands";
import { renderEmail, type Fields } from "@/lib/email/templates";

export type SendResult = "sent" | "not_configured" | "render_failed" | "failed";

/** Brand Connect serves on this host; EXFCT unless it is a Registry host. */
export function brandForHost(host: string | null | undefined): EmailBrand {
  return /(^|\.)regulation-registry\.com$/i.test((host ?? "").split(":")[0] ?? "") ? "regulation-registry" : "rtfct";
}

/**
 * Renders a branded template and hands it to the n8n mail relay behind RTFCT_NOTIFY_WEBHOOK_URL,
 * which sends it through Stalwart from the brand's display name. Never throws.
 */
export async function sendBrandedEmail(input: { event: string; to: string; template: string; brand: EmailBrand; fields: Fields; replyTo?: string }): Promise<SendResult> {
  const url = process.env.RTFCT_NOTIFY_WEBHOOK_URL?.trim();
  if (!url) return "not_configured";
  let email;
  try {
    email = renderEmail(input.template, input.brand, input.fields);
  } catch {
    return "render_failed";
  }
  const headers: Record<string, string> = { "content-type": "application/json" };
  const secret = process.env.RTFCT_NOTIFY_WEBHOOK_SECRET?.trim();
  if (secret) headers.authorization = `Bearer ${secret}`;
  try {
    const res = await fetch(url, {
      method: "POST",
      headers,
      body: JSON.stringify({ event: input.event, contact_email: input.to, ...(input.replyTo ? { reply_to: input.replyTo } : {}), at: new Date().toISOString(), email }),
    });
    await res.body?.cancel();
    return res.ok ? "sent" : "failed";
  } catch {
    return "failed";
  }
}
