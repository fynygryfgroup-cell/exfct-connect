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

export type LagoMeter = { code: string; name: string; units: number; included: number | null };

function includedUnits(properties: Record<string, unknown> | undefined): number | null {
  if (!properties) return null;
  const free = Number(properties.free_units ?? NaN);
  if (Number.isFinite(free) && free > 0) return free;
  const ranges = properties.graduated_ranges as { to_value?: unknown; flat_amount?: unknown; per_unit_amount?: unknown }[] | undefined;
  const first = ranges?.[0];
  if (first && first.to_value != null && Number(first.per_unit_amount ?? 0) === 0) return Number(first.to_value);
  return null;
}

/**
 * Current-period usage for a deal's subscription, with the included quantity
 * read from the plan's own charge model (nothing hard-coded here).
 */
export async function currentLagoUsage(
  externalCustomerId: string,
  externalSubscriptionId: string,
  planCode: string,
): Promise<{ configured: false } | { configured: true; ok: false; error: string } | { configured: true; ok: true; meters: LagoMeter[] }> {
  const cfg = lagoConfig();
  if (!cfg) return { configured: false };
  const headers = { Authorization: `Bearer ${cfg.key}` };
  try {
    const [usageRes, planRes] = await Promise.all([
      fetch(
        `${cfg.url}/api/v1/customers/${encodeURIComponent(externalCustomerId)}/current_usage?external_subscription_id=${encodeURIComponent(externalSubscriptionId)}`,
        { headers },
      ),
      fetch(`${cfg.url}/api/v1/plans/${encodeURIComponent(planCode)}`, { headers }),
    ]);
    if (!usageRes.ok) return { configured: true, ok: false, error: `lago_usage:${usageRes.status}` };
    const usage = (await usageRes.json()) as {
      customer_usage?: { charges_usage?: { units?: string; billable_metric?: { code?: string; name?: string } }[] };
    };
    const plan = planRes.ok
      ? ((await planRes.json()) as { plan?: { charges?: { billable_metric_code?: string; properties?: Record<string, unknown> }[] } })
      : {};
    const included = new Map((plan.plan?.charges ?? []).map((c) => [c.billable_metric_code ?? "", includedUnits(c.properties)]));
    const meters = (usage.customer_usage?.charges_usage ?? []).map((c) => {
      const code = c.billable_metric?.code ?? "";
      return { code, name: c.billable_metric?.name ?? code, units: Number(c.units ?? 0), included: included.get(code) ?? null };
    });
    return { configured: true, ok: true, meters };
  } catch {
    return { configured: true, ok: false, error: "lago_unreachable" };
  }
}

/** Lago HMAC webhooks: base64 HMAC-SHA256 of the raw body under the org's HMAC key. */
export async function verifyLagoWebhook(rawBody: string, signature: string | null, hmacKey: string): Promise<boolean> {
  if (!signature) return false;
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(hmacKey), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const mac = new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(rawBody)));
  const expected = btoa(String.fromCharCode(...mac));
  if (expected.length !== signature.length) return false;
  let diff = 0;
  for (let i = 0; i < expected.length; i++) diff |= expected.charCodeAt(i) ^ signature.charCodeAt(i);
  return diff === 0;
}

export const METER_CODES = { records: "record_requests", tokens: "token_ingestion" } as const;

/** The two usage meters every RTFCT plan charges against. 422 means the metric already exists. */
export async function ensureBillableMetrics(): Promise<{ ok: boolean; error?: string }> {
  const cfg = lagoConfig();
  if (!cfg) return { ok: false, error: "lago_not_configured" };
  const metrics = [
    { name: "Record requests", code: METER_CODES.records, aggregation_type: "count_agg" },
    { name: "Token ingestion", code: METER_CODES.tokens, aggregation_type: "sum_agg", field_name: "tokens" },
  ];
  for (const metric of metrics) {
    const res = await lagoPost(cfg, "/api/v1/billable_metrics", { billable_metric: metric });
    if (!res.ok && res.status !== 422) return { ok: false, error: `metric:${metric.code}:${res.status}` };
  }
  return { ok: true };
}

/**
 * Usage alerts at 80% (warning-80) and 150% (suspend-150) of each meter's
 * included units, read from the plan's own charges. Lago posts
 * `alert.triggered` to /api/lago/webhook; nothing here suspends anything.
 */
export async function ensureUsageAlerts(planCode: string, subscriptionId: string): Promise<{ ok: boolean; error?: string }> {
  const cfg = lagoConfig();
  if (!cfg) return { ok: false, error: "lago_not_configured" };
  const planRes = await fetch(`${cfg.url}/api/v1/plans/${encodeURIComponent(planCode)}`, { headers: { Authorization: `Bearer ${cfg.key}` } });
  if (!planRes.ok) return { ok: false, error: `plan:${planRes.status}` };
  const plan = (await planRes.json()) as { plan?: { charges?: { billable_metric_code?: string; properties?: Record<string, unknown> }[] } };
  for (const charge of plan.plan?.charges ?? []) {
    const code = charge.billable_metric_code ?? "";
    const included = includedUnits(charge.properties);
    if (!included || !Object.values(METER_CODES).includes(code as never)) continue;
    const res = await lagoPost(cfg, `/api/v1/subscriptions/${encodeURIComponent(subscriptionId)}/alerts`, {
      alert: {
        alert_type: "billable_metric_current_usage_units",
        billable_metric_code: code,
        code: `${code}-usage`,
        name: `${code} usage`,
        thresholds: [
          { code: "warning-80", value: Math.round(included * 0.8) },
          { code: "suspend-150", value: Math.round(included * 1.5) },
        ],
      },
    });
    if (!res.ok && res.status !== 422) return { ok: false, error: `alert:${code}:${res.status}` };
  }
  return { ok: true };
}
