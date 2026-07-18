-- D1 / SQLite — MUST mirror shared/schema/gaas-schema.sql (Adamas SCHEMA SYNC).
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS licenses (
  id TEXT NOT NULL PRIMARY KEY,
  access_windows TEXT NOT NULL DEFAULT '[]',
  window_duration_seconds INTEGER NOT NULL DEFAULT 1800,
  max_daily_access_hours REAL NOT NULL DEFAULT 2.0,
  allowed_ips TEXT NOT NULL DEFAULT '[]',
  mfa_required INTEGER NOT NULL DEFAULT 1,
  bearer_token TEXT NOT NULL,
  sovereign_tier TEXT NOT NULL,
  commercial_plan TEXT NOT NULL DEFAULT 'STARTER',
  subject TEXT NOT NULL,
  issued_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE UNIQUE INDEX IF NOT EXISTS licenses_bearer_token_key ON licenses (bearer_token);

CREATE TABLE IF NOT EXISTS artifacts (
  artifact_id TEXT NOT NULL PRIMARY KEY,
  client_id TEXT NOT NULL,
  content_hash TEXT NOT NULL,
  r2_key TEXT NOT NULL,
  retention_expires_at INTEGER NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  jurisdiction TEXT,
  engine_ref TEXT,
  CONSTRAINT artifacts_client_id_fkey FOREIGN KEY (client_id) REFERENCES licenses (id) ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE IF NOT EXISTS usage_tracking (
  id TEXT NOT NULL PRIMARY KEY,
  client_id TEXT NOT NULL,
  month TEXT NOT NULL,
  units INTEGER NOT NULL DEFAULT 0,
  CONSTRAINT usage_tracking_client_id_fkey FOREIGN KEY (client_id) REFERENCES licenses (id) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT usage_tracking_client_month_uniq UNIQUE (client_id, month)
);

CREATE TABLE IF NOT EXISTS billing_events (
  id TEXT NOT NULL PRIMARY KEY,
  client_id TEXT NOT NULL,
  amount_cents INTEGER NOT NULL,
  currency TEXT NOT NULL DEFAULT 'usd',
  kind TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  CONSTRAINT billing_events_client_id_fkey FOREIGN KEY (client_id) REFERENCES licenses (id) ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE IF NOT EXISTS access_logs (
  id TEXT NOT NULL PRIMARY KEY,
  client_id TEXT,
  artifact_id TEXT,
  action TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  CONSTRAINT access_logs_client_id_fkey FOREIGN KEY (client_id) REFERENCES licenses (id) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT access_logs_artifact_id_fkey FOREIGN KEY (artifact_id) REFERENCES artifacts (artifact_id) ON DELETE SET NULL ON UPDATE CASCADE
);
