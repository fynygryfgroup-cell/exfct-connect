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

export type LagoPlanCheck =
  | { configured: false }
  | { configured: true; ok: true }
  | { configured: true; ok: false; error: "plan_not_billable" | "plan_price_mismatch" | "lago_unreachable" };

/**
 * Asserts the plan is actually billable *before* a contract goes out: a plan
 * missing from Lago, or priced differently there than on rtfct.net, would
 * otherwise only surface after the customer had signed — leaving a signed deal
 * that can never be invoiced, or one invoiced at a price nobody agreed to.
 */
export async function verifyLagoPlan(
  planCode: string,
  amountCents: number,
): Promise<LagoPlanCheck> {
  const cfg = lagoConfig();
  if (!cfg) return { configured: false };

  try {
    const res = await fetch(`${cfg.url}/api/v1/plans/${encodeURIComponent(planCode)}`, {
      headers: { Authorization: `Bearer ${cfg.key}` },
    });
    if (res.status === 404) return { configured: true, ok: false, error: "plan_not_billable" };
    if (!res.ok) return { configured: true, ok: false, error: "lago_unreachable" };
    const body = (await res.json()) as { plan?: { amount_cents?: number } };
    if (body.plan?.amount_cents !== amountCents) {
      return { configured: true, ok: false, error: "plan_price_mismatch" };
    }
    return { configured: true, ok: true };
  } catch {
    return { configured: true, ok: false, error: "lago_unreachable" };
  }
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
        billing_time: "anniversary",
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
