-- Stripe platform (FYNYGRYF GROUP LLC): connected subsidiaries, Billing
-- subscriptions and the webhook event log. stripe_events.id is the Stripe
-- event id, so a redelivered event is recorded once and handled once.
CREATE TABLE IF NOT EXISTS stripe_connected_accounts (
  entity_key TEXT PRIMARY KEY,
  account_id TEXT NOT NULL UNIQUE,
  transfers_status TEXT NOT NULL DEFAULT 'pending',
  details_submitted INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS stripe_subscriptions (
  id TEXT PRIMARY KEY,
  customer_id TEXT NOT NULL,
  entity_key TEXT,
  price_lookup_key TEXT,
  status TEXT NOT NULL,
  current_period_end TEXT,
  cancel_at_period_end INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS stripe_events (
  id TEXT PRIMARY KEY,
  type TEXT NOT NULL,
  object_id TEXT,
  account_id TEXT,
  outcome TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_stripe_events_object ON stripe_events(object_id);
