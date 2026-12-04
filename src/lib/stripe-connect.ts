import { stripeV2, type StripeV2Result } from "@/lib/stripe";
import { accountKey, type StripeEntity } from "@/lib/stripe-entities";
import { getConnectedAccount, saveConnectedAccount } from "@/lib/stripe-store";

type V2Account = { id: string; metadata?: Record<string, string>; configuration?: { recipient?: { capabilities?: { stripe_balance?: { stripe_transfers?: { status?: string } } } } } };

/** An account already created for this identity, e.g. CIVITAS GROUP's, shared by EXFCT and the advisory practice. */
async function findAccount(account: string): Promise<string | null> {
  let path: string | null = "/v2/core/accounts?limit=100";
  while (path) {
    const res: StripeV2Result<{ data: V2Account[]; next_page_url?: string | null }> = await stripeV2("GET", path);
    if (!res.ok) return null;
    const hit = res.data.data.find((a: V2Account) => a.metadata?.entity === account);
    if (hit) return hit.id;
    path = res.data.next_page_url ?? null;
  }
  return null;
}

/**
 * One connected account per subsidiary: Accounts v2 recipient (receives
 * destination-charge transfers), Express dashboard, platform-owned fees and
 * losses because the platform is merchant of record. Idempotent per entity.
 */
export async function ensureConnectedAccount(entity: StripeEntity, contactEmail: string): Promise<{ ok: true; accountId: string } | { ok: false; error: string }> {
  // An entity still collecting on the platform can onboard its future `account` before it switches over.
  if (entity.platform && !entity.account) return { ok: false, error: "platform_entity_has_no_connected_account" };
  const existing = await getConnectedAccount(entity.key);
  if (existing) return { ok: true, accountId: existing.accountId };
  const account = accountKey(entity);
  const found = await findAccount(account);
  if (found) {
    await saveConnectedAccount(entity.key, found);
    return { ok: true, accountId: found };
  }
  const res = await stripeV2<V2Account>(
    "POST",
    "/v2/core/accounts",
    {
      display_name: entity.displayName,
      contact_email: contactEmail,
      identity: { country: "us", entity_type: "company" },
      dashboard: "express",
      defaults: { currency: "usd", responsibilities: { fees_collector: "application", losses_collector: "application" } },
      configuration: { recipient: { capabilities: { stripe_balance: { stripe_transfers: { requested: true } } } } },
      metadata: { entity: account },
    },
    `connected-account-${account}`,
  );
  if (!res.ok) return { ok: false, error: res.error };
  await saveConnectedAccount(entity.key, res.data.id);
  return { ok: true, accountId: res.data.id };
}

/** Stripe-hosted onboarding link for the subsidiary's representative. */
export async function onboardingLink(accountId: string, origin: string): Promise<{ ok: true; url: string } | { ok: false; error: string }> {
  const res = await stripeV2<{ url: string }>("POST", "/v2/core/account_links", {
    account: accountId,
    use_case: {
      type: "account_onboarding",
      account_onboarding: {
        configurations: ["recipient"],
        refresh_url: `${origin}/api/stripe/connect/accounts?refresh=${encodeURIComponent(accountId)}`,
        return_url: `${origin}/?stripe_onboarded=${encodeURIComponent(accountId)}`,
      },
    },
  });
  return res.ok ? { ok: true, url: res.data.url } : { ok: false, error: res.error };
}

/** Live transfer capability status, checked before any destination charge. */
export async function transfersStatus(accountId: string): Promise<string> {
  const res = await stripeV2<V2Account>("GET", `/v2/core/accounts/${encodeURIComponent(accountId)}?include=configuration.recipient`);
  if (!res.ok) return "unknown";
  return res.data.configuration?.recipient?.capabilities?.stripe_balance?.stripe_transfers?.status ?? "unknown";
}

/**
 * Where an entity's money goes: undefined for the platform itself, the
 * connected account id when its transfers are active, or an error so a charge
 * is never taken for a subsidiary that cannot be paid.
 */
export async function destinationFor(entity: StripeEntity): Promise<{ ok: true; destination?: string } | { ok: false; error: string }> {
  if (entity.platform) return { ok: true };
  const row = await getConnectedAccount(entity.key);
  if (!row) return { ok: false, error: "entity_not_onboarded" };
  const status = await transfersStatus(row.accountId);
  return status === "active" ? { ok: true, destination: row.accountId } : { ok: false, error: `entity_transfers_${status}` };
}
