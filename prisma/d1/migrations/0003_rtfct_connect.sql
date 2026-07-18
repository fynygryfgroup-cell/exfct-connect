CREATE TABLE IF NOT EXISTS connect_msa_executions (
  id TEXT NOT NULL PRIMARY KEY,
  tier_id TEXT NOT NULL,
  admin_json TEXT NOT NULL,
  signer_name TEXT NOT NULL,
  legal_executed_at TEXT NOT NULL,
  legal_ip TEXT NOT NULL,
  user_agent TEXT,
  entity TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS connect_checkout_events (
  id TEXT NOT NULL PRIMARY KEY,
  checkout_id TEXT NOT NULL,
  kind TEXT NOT NULL,
  detail_json TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_connect_checkout_events_checkout_id ON connect_checkout_events (checkout_id);

CREATE TABLE IF NOT EXISTS connect_provision_requests (
  id TEXT NOT NULL PRIMARY KEY,
  checkout_id TEXT NOT NULL,
  payload_json TEXT NOT NULL,
  atlas_status INTEGER,
  atlas_response TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_connect_provision_requests_checkout_id ON connect_provision_requests (checkout_id);
