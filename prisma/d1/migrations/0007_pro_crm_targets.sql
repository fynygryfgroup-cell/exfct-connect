-- Vanguard PRO-CRM — outbound sandbox targets (Interface Trap); internal telemetry only (no GA tags).
CREATE TABLE IF NOT EXISTS pro_crm_targets (
  id TEXT NOT NULL PRIMARY KEY,
  sandbox_url_hash TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL DEFAULT 'PROVISIONED',
  expiration_date TEXT NOT NULL,
  gc_email TEXT NOT NULL,
  gap_analysis_payload TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  CONSTRAINT pro_crm_targets_status_chk CHECK (
    status IN ('PROVISIONED', 'VIEWED', 'EXPIRED', 'WIPED', 'BRIEFING_REQUESTED')
  )
);

CREATE INDEX IF NOT EXISTS idx_pro_crm_targets_expiration ON pro_crm_targets (expiration_date);
CREATE INDEX IF NOT EXISTS idx_pro_crm_targets_status ON pro_crm_targets (status);

-- Operator seed (example): INSERT with datetime('now','+7 days') for expiration_date; sandbox_url_hash must match /risk-intelligence/[hash].
