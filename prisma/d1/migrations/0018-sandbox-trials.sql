-- 10-Day Isolated Sandbox: one per corporate domain, never renewed.
CREATE TABLE IF NOT EXISTS sandbox_trials (
  id TEXT PRIMARY KEY, domain TEXT NOT NULL UNIQUE, email TEXT NOT NULL, name TEXT NOT NULL, company TEXT NOT NULL,
  state TEXT NOT NULL DEFAULT 'pending', verify_hash TEXT NOT NULL UNIQUE, verify_expires TEXT NOT NULL,
  tenant_id TEXT, activated_at TEXT, expires_at TEXT, grace_ends_at TEXT, purged_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_sandbox_trials_state ON sandbox_trials (state);
