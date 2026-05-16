/**
 * Operator-configured automation hooks for PRO-CRM (n8n or compatible HTTPS receivers).
 * Never includes tenant API secrets — operators bind credentials inside their automation host.
 */

type TrustFirstPayload = {
  event: "msa_executed_trust_first";
  checkout_id: string;
  tier_id: string;
  connect_tenant_id: string | null;
  legal_executed_at: string;
  activation_timestamp_iso: string;
  company: string;
  signer_email: string;
};

/** Fire-and-forget POST when `RTFCT_N8N_WEBHOOK_TRUST_FIRST_MSA` is set. */
export function fireTrustFirstMsaExecutedWebhook(payload: TrustFirstPayload): void {
  const url = process.env.RTFCT_N8N_WEBHOOK_TRUST_FIRST_MSA?.trim();
  if (!url) return;

  const secret = process.env.RTFCT_N8N_WEBHOOK_AUTHENTICATION_SHARED_SECRET?.trim();
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (secret) {
    headers.Authorization = `Bearer ${secret}`;
  }

  void fetch(url, {
    method: "POST",
    headers,
    body: JSON.stringify(payload),
  }).catch((err) => console.error("pro_crm_webhook_post_failed_trust_first", err));
}
