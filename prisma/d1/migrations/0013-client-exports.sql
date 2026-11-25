-- Schedule E client exports. Each row is one generated deliverable: a
-- result-only projection produced by the rtfct-exporter worker, sealed in R2
-- and served back only after re-checking its SHA-256. Failed attempts are kept
-- with their error so a request is never silently dropped.
CREATE TABLE IF NOT EXISTS client_exports (
  id TEXT PRIMARY KEY,
  client_org_id TEXT NOT NULL REFERENCES client_orgs(id),
  report_type TEXT NOT NULL CHECK (report_type IN ('record-ledger', 'clearance-decisions', 'chain-of-custody', 'full-export')),
  period_from TEXT NOT NULL,
  period_to TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('READY', 'FAILED')),
  error TEXT,
  r2_key TEXT,
  sha256 TEXT,
  byte_size INTEGER,
  record_count INTEGER,
  truncated INTEGER NOT NULL DEFAULT 0,
  requested_by TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_client_exports_org ON client_exports(client_org_id, created_at);
