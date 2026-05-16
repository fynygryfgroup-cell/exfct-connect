/**
 * Internal automation hooks for Vanguard PRO-CRM (n8n / operator receivers).
 * Not invoked when URLs are unset — no outbound telemetry without explicit operator wiring.
 */

export function fireProCrmSandboxStatusWebhook(payload: {
  sandbox_url_hash: string;
  status: string;
  /** Present only when transitioning out of PROVISIONED for killswitch workflows. */
  previous_status?: string;
}): void {
  const url = process.env.PRO_CRM_N8N_STATUS_WEBHOOK_URL?.trim();
  if (!url) return;

  const secret = process.env.PRO_CRM_N8N_WEBHOOK_AUTHENTICATION_SHARED_SECRET?.trim();
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (secret) headers.Authorization = `Bearer ${secret}`;

  void fetch(url, {
    method: "POST",
    headers,
    body: JSON.stringify(payload),
  }).catch((err) => console.error("pro_crm_status_webhook_failed", err));
}

/** GC routing — typically forwarded by n8n to Linear / Slack as institutional alerts only. */
export function fireProCrmBriefingRequestedWebhook(payload: {
  sandbox_url_hash: string;
  status: string;
  gc_email: string;
  briefing_lane: "architectural";
}): void {
  const url = process.env.PRO_CRM_BRIEFING_INTERNAL_WEBHOOK_URL?.trim();
  if (!url) return;

  const secret = process.env.PRO_CRM_BRIEFING_WEBHOOK_SECRET?.trim();
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (secret) headers.Authorization = `Bearer ${secret}`;

  void fetch(url, {
    method: "POST",
    headers,
    body: JSON.stringify(payload),
  }).catch((err) => console.error("pro_crm_briefing_webhook_failed", err));
}
