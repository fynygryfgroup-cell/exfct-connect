import { prisma } from "@/lib/prisma";

/** Same DDL as prisma/d1/migrations/0014-stripe-billing.sql, for databases that have not run it yet. */
export async function ensureStripeTables(): Promise<void> {
  await prisma.$executeRawUnsafe(`CREATE TABLE IF NOT EXISTS stripe_connected_accounts (
    entity_key TEXT PRIMARY KEY, account_id TEXT NOT NULL UNIQUE,
    transfers_status TEXT NOT NULL DEFAULT 'pending', details_submitted INTEGER NOT NULL DEFAULT 0,
    updated_at TEXT NOT NULL DEFAULT (datetime('now')))`);
  await prisma.$executeRawUnsafe(`CREATE TABLE IF NOT EXISTS stripe_subscriptions (
    id TEXT PRIMARY KEY, customer_id TEXT NOT NULL, entity_key TEXT, price_lookup_key TEXT,
    status TEXT NOT NULL, current_period_end TEXT, cancel_at_period_end INTEGER NOT NULL DEFAULT 0,
    updated_at TEXT NOT NULL DEFAULT (datetime('now')))`);
  await prisma.$executeRawUnsafe(`CREATE TABLE IF NOT EXISTS stripe_events (
    id TEXT PRIMARY KEY, type TEXT NOT NULL, object_id TEXT, account_id TEXT, outcome TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now')))`);
}

export type ConnectedAccountRow = { entityKey: string; accountId: string; transfersStatus: string; detailsSubmitted: boolean };

export async function getConnectedAccount(entityKey: string): Promise<ConnectedAccountRow | null> {
  await ensureStripeTables();
  const rows = await prisma.$queryRaw<{ entity_key: string; account_id: string; transfers_status: string; details_submitted: number }[]>`
    SELECT entity_key, account_id, transfers_status, details_submitted FROM stripe_connected_accounts WHERE entity_key = ${entityKey}`;
  const r = rows[0];
  return r ? { entityKey: r.entity_key, accountId: r.account_id, transfersStatus: r.transfers_status, detailsSubmitted: Boolean(r.details_submitted) } : null;
}

export async function saveConnectedAccount(entityKey: string, accountId: string): Promise<void> {
  await ensureStripeTables();
  await prisma.$executeRaw`
    INSERT INTO stripe_connected_accounts (entity_key, account_id) VALUES (${entityKey}, ${accountId})
    ON CONFLICT(entity_key) DO NOTHING`;
}

/** account.updated: returns false when the account is not one of ours. */
export async function updateConnectedAccountStatus(accountId: string, transfersStatus: string, detailsSubmitted: boolean): Promise<boolean> {
  await ensureStripeTables();
  const changed = await prisma.$executeRaw`
    UPDATE stripe_connected_accounts
    SET transfers_status = ${transfersStatus}, details_submitted = ${detailsSubmitted ? 1 : 0}, updated_at = datetime('now')
    WHERE account_id = ${accountId}`;
  return Number(changed) > 0;
}

export type SubscriptionRow = {
  id: string;
  customerId: string;
  entityKey: string | null;
  priceLookupKey: string | null;
  status: string;
  currentPeriodEnd: string | null;
  cancelAtPeriodEnd: boolean;
};

export async function upsertSubscription(s: SubscriptionRow): Promise<void> {
  await ensureStripeTables();
  await prisma.$executeRaw`
    INSERT INTO stripe_subscriptions (id, customer_id, entity_key, price_lookup_key, status, current_period_end, cancel_at_period_end)
    VALUES (${s.id}, ${s.customerId}, ${s.entityKey}, ${s.priceLookupKey}, ${s.status}, ${s.currentPeriodEnd}, ${s.cancelAtPeriodEnd ? 1 : 0})
    ON CONFLICT(id) DO UPDATE SET status = excluded.status, entity_key = COALESCE(excluded.entity_key, entity_key),
      price_lookup_key = COALESCE(excluded.price_lookup_key, price_lookup_key), current_period_end = excluded.current_period_end,
      cancel_at_period_end = excluded.cancel_at_period_end, updated_at = datetime('now')`;
}

/** Records the event once; false means Stripe redelivered an event already handled. */
export async function claimStripeEvent(id: string, type: string, objectId: string | null, accountId: string | null): Promise<boolean> {
  await ensureStripeTables();
  const changed = await prisma.$executeRaw`
    INSERT INTO stripe_events (id, type, object_id, account_id) VALUES (${id}, ${type}, ${objectId}, ${accountId})
    ON CONFLICT(id) DO NOTHING`;
  return Number(changed) > 0;
}

/** Forgets a claimed event whose handling failed, so Stripe's redelivery runs it again. */
export async function releaseStripeEvent(id: string): Promise<void> {
  await prisma.$executeRaw`DELETE FROM stripe_events WHERE id = ${id}`;
}

export async function setStripeEventOutcome(id: string, outcome: string): Promise<void> {
  await prisma.$executeRaw`UPDATE stripe_events SET outcome = ${outcome.slice(0, 200)} WHERE id = ${id}`;
}
