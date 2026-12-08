/**
 * Server-side client for the RTFCT Clearance tenant-admin API. The admin key
 * never leaves the server; tenant keys are only ever issued by `issueTenantKey`
 * at claim time and are not stored by Connect.
 */

export const INTERCEPTOR_DEFAULT_PACKS = ["corporate-baseline"];

type Config = { url: string; adminKey: string };

function config(): Config | null {
  const url = process.env.RTFCT_INTERCEPTOR_URL?.trim().replace(/\/+$/, "");
  const adminKey = process.env.RTFCT_INTERCEPTOR_ADMIN_KEY?.trim();
  return url && adminKey ? { url, adminKey } : null;
}

export function interceptorBaseUrl(): string | null {
  return config()?.url ?? null;
}

async function sha256Hex(value: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

/** Deterministic per deal, so retries and the sweep never create a second tenant. */
export async function tenantIdForDeal(dealId: string, company: string): Promise<string> {
  const slug =
    company
      .toLowerCase()
      .normalize("NFKD")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 24)
      .replace(/-+$/, "") || "client";
  return `${slug}-${(await sha256Hex(dealId)).slice(0, 8)}`;
}

/** Monthly Clearance meter limits; they drive the 80 / 100 / 150 % usage alerts. A missing meter has no limit. */
export type TenantLimits = { requests?: number; tokens?: number; registry?: number };

export type TenantResult =
  | { ok: true; tenantId: string }
  | { ok: false; configured: boolean; error: string };

/**
 * Creates the tenant in AUDIT mode; an existing tenant with the same id counts as done.
 * `tribunal` enables the TRIBUNAL add-on routes, including on an existing tenant.
 */
export async function ensureTenant(
  tenantId: string,
  name: string,
  packs = INTERCEPTOR_DEFAULT_PACKS,
  tribunal = false,
  limits?: TenantLimits,
): Promise<TenantResult> {
  const cfg = config();
  if (!cfg) return { ok: false, configured: false, error: "interceptor_not_configured" };
  try {
    const res = await fetch(`${cfg.url}/v1/rtfct/admin/tenants`, {
      method: "POST",
      headers: { authorization: `Bearer ${cfg.adminKey}`, "content-type": "application/json" },
      body: JSON.stringify({ id: tenantId, name: name.slice(0, 120), packs, mode: "AUDIT", tribunal, ...(limits ? { limits } : {}) }),
    });
    // The 201 body carries a key; it is dropped here and a fresh one is issued at claim time.
    await res.body?.cancel();
    if (res.status === 409 && tribunal) {
      const on = await fetch(`${cfg.url}/v1/rtfct/admin/tenants/${encodeURIComponent(tenantId)}/tribunal-on`, {
        method: "POST",
        headers: { authorization: `Bearer ${cfg.adminKey}`, "content-type": "application/json" },
        body: "{}",
      });
      await on.body?.cancel();
      if (!on.ok) return { ok: false, configured: true, error: `interceptor-tribunal:${on.status}` };
    }
    if (res.status === 409 && limits) {
      const put = await fetch(`${cfg.url}/v1/rtfct/admin/tenants/${encodeURIComponent(tenantId)}/limits`, {
        method: "PUT",
        headers: { authorization: `Bearer ${cfg.adminKey}`, "content-type": "application/json" },
        body: JSON.stringify(limits),
      });
      await put.body?.cancel();
      if (!put.ok) return { ok: false, configured: true, error: `interceptor-limits:${put.status}` };
    }
    if (res.status === 201 || res.status === 409) return { ok: true, tenantId };
    return { ok: false, configured: true, error: `interceptor:${res.status}` };
  } catch (err) {
    return { ok: false, configured: true, error: `interceptor:${err instanceof Error ? err.message : "network"}` };
  }
}

/** Rotates the tenant key and returns the new value once. */
export async function issueTenantKey(tenantId: string): Promise<{ ok: true; key: string } | { ok: false; error: string }> {
  const cfg = config();
  if (!cfg) return { ok: false, error: "interceptor_not_configured" };
  // The Interceptor's D1 sheds load for ~10 s windows; back off across one so a
  // busy ledger does not cost the customer a click.
  const waits = [0, 1500, 4000];
  let last = "interceptor:network";
  for (let attempt = 0; attempt < waits.length; attempt++) {
    if (waits[attempt]) await new Promise((r) => setTimeout(r, waits[attempt]));
    try {
      const res = await fetch(`${cfg.url}/v1/rtfct/admin/tenants/${encodeURIComponent(tenantId)}/rotate`, {
        method: "POST",
        headers: { authorization: `Bearer ${cfg.adminKey}` },
      });
      if (res.ok) {
        const body = (await res.json()) as { key?: string };
        return body.key ? { ok: true, key: body.key } : { ok: false, error: "interceptor:no_key" };
      }
      last = `interceptor:${res.status}`;
      if (res.status < 500) break;
    } catch (err) {
      last = `interceptor:${err instanceof Error ? err.message : "network"}`;
    }
  }
  return { ok: false, error: last };
}

/** Suspended tenants' keys stop passing traffic; their sealed records are untouched. */
export async function suspendTenant(tenantId: string): Promise<{ ok: true } | { ok: false; error: string }> {
  const cfg = config();
  if (!cfg) return { ok: false, error: "interceptor_not_configured" };
  try {
    const res = await fetch(`${cfg.url}/v1/rtfct/admin/tenants/${encodeURIComponent(tenantId)}/suspend`, {
      method: "POST",
      headers: { authorization: `Bearer ${cfg.adminKey}` },
    });
    await res.body?.cancel();
    return res.ok ? { ok: true } : { ok: false, error: `interceptor:${res.status}` };
  } catch (err) {
    return { ok: false, error: `interceptor:${err instanceof Error ? err.message : "network"}` };
  }
}

export function newClaimToken(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

export const claimTokenHash = sha256Hex;
