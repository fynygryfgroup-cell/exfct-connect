/**
 * Lago billing client (server-side). Creates the customer and starts the
 * subscription on the selected plan; Lago then issues the monthly invoice with
 * wire instructions. This is only ever called after the signature gate.
 *
 * Deterministic external IDs (derived from the durable deal id) make customer
 * and subscription creation idempotent under retries.
 */

const DEFAULT_LAGO_API_URL = "https://lago.fynygryfgroup.com";

export interface LagoCustomerInput {
  externalId: string;
  name: string;
  email: string;
}

export interface LagoResult {
  configured: boolean;
  ok?: boolean;
  customerId?: string;
  subscriptionId?: string;
  error?: string;
}

function lagoConfig(): { url: string; key: string } | null {
  const key = process.env.LAGO_API_KEY?.trim();
  if (!key) return null;
  const url = (process.env.LAGO_API_URL?.trim() || DEFAULT_LAGO_API_URL).replace(/\/+$/, "");
  return { url, key };
}

async function lagoPost(
  cfg: { url: string; key: string },
  path: string,
  body: Record<string, unknown>,
): Promise<Response> {
  return fetch(`${cfg.url}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${cfg.key}` },
    body: JSON.stringify(body),
  });
}

/** Lago treats a repeated external_id as an upsert, so retries are safe. */
export async function createLagoSubscription(
  planCode: string,
  customer: LagoCustomerInput,
): Promise<LagoResult> {
  const cfg = lagoConfig();
  if (!cfg) return { configured: false };

  try {
    const customerRes = await lagoPost(cfg, "/api/v1/customers", {
      customer: { external_id: customer.externalId, name: customer.name, email: customer.email },
    });
    if (!customerRes.ok) {
      return { configured: true, ok: false, error: `customer:${customerRes.status}` };
    }

    const subExternalId = `${customer.externalId}-${planCode}`;
    const subRes = await lagoPost(cfg, "/api/v1/subscriptions", {
      subscription: {
        external_customer_id: customer.externalId,
        plan_code: planCode,
        external_id: subExternalId,
      },
    });
    if (!subRes.ok) {
      return { configured: true, ok: false, customerId: customer.externalId, error: `subscription:${subRes.status}` };
    }

    return { configured: true, ok: true, customerId: customer.externalId, subscriptionId: subExternalId };
  } catch (err) {
    return { configured: true, ok: false, error: err instanceof Error ? err.message : "network" };
  }
}
