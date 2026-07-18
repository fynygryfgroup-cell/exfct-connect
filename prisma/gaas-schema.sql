-- =============================================================================
-- GAAS / RTFCT — CANONICAL SQLITE DDL (D1-compatible)
-- Master reference: Anthony directive — SCHEMA SYNC AUDIT (Adamas VC014)
-- Sovereign Zero Trust: https://fynygryfgroup.com
-- Colorado SB 24-205: https://leg.colorado.gov/bills/sb24-205
-- =============================================================================
--
-- AUDIT STATUS (line-by-line vs directive):
-- [PASS] licenses.access_windows — JSON array (TEXT JSON1 / stored JSON string)
-- [PASS] licenses.window_duration_seconds — INTEGER NOT NULL DEFAULT 1800
-- [PASS] licenses.max_daily_access_hours — REAL NOT NULL DEFAULT 2.0 (Institutional Amnesia safeguard)
-- [PASS] licenses.allowed_ips — JSON array (TEXT) for Sovereign Zero Trust IP allowlists
-- [PASS] licenses.mfa_required — INTEGER NOT NULL 0/1
-- [PASS] artifacts.artifact_id — PRIMARY KEY
-- [PASS] artifacts.client_id — NOT NULL FK → licenses(id)
-- [PASS] artifacts.content_hash — separate from r2_key (collision-safe VLT addressing)
-- [PASS] artifacts.r2_key — separate from content_hash
-- [PASS] artifacts.retention_expires_at — INTEGER NOT NULL (Unix epoch seconds; CO SB 24-205 horizon)
-- [PASS] usage_tracking UNIQUE(client_id, month)
-- [PASS] billing_events.amount_cents — INTEGER NOT NULL (no float currency)
-- =============================================================================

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
  purge_eligible_at INTEGER,
  legal_hold INTEGER NOT NULL DEFAULT 0,
  hold_reason TEXT,
  last_integrity_check_at INTEGER,
  integrity_status TEXT NOT NULL DEFAULT 'VALID',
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
  detail TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  CONSTRAINT access_logs_client_id_fkey FOREIGN KEY (client_id) REFERENCES licenses (id) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT access_logs_artifact_id_fkey FOREIGN KEY (artifact_id) REFERENCES artifacts (artifact_id) ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_artifacts_purge_lookup ON artifacts (purge_eligible_at, legal_hold) WHERE legal_hold = 0;

CREATE TABLE IF NOT EXISTS connect_msa_executions (
  id TEXT NOT NULL PRIMARY KEY,
  tier_id TEXT NOT NULL,
  admin_json TEXT NOT NULL,
  signer_name TEXT NOT NULL,
  legal_executed_at TEXT NOT NULL,
  legal_ip TEXT NOT NULL,
  user_agent TEXT,
  entity TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  wholesale_sub_vault_count INTEGER NOT NULL DEFAULT 0,
  annual_commitment_cents INTEGER NOT NULL DEFAULT 0,
  connect_tenant_id TEXT,
  connect_tenant_api_key TEXT,
  signatory_email TEXT,
  project_lead_email TEXT,
  ciso_email TEXT,
  ap_email TEXT,
  route_instant_alerts INTEGER NOT NULL DEFAULT 1,
  route_monthly_summaries INTEGER NOT NULL DEFAULT 1,
  route_billing INTEGER NOT NULL DEFAULT 1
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

CREATE TABLE IF NOT EXISTS events_metadata (
  event_id TEXT NOT NULL PRIMARY KEY,
  checkout_id TEXT NOT NULL,
  department_tag TEXT,
  rule_id TEXT,
  action_prevented INTEGER NOT NULL DEFAULT 0,
  recorded_at TEXT NOT NULL DEFAULT (datetime('now')),
  CONSTRAINT events_metadata_checkout_id_fkey FOREIGN KEY (checkout_id) REFERENCES connect_msa_executions (id) ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_events_metadata_checkout_recorded ON events_metadata (checkout_id, recorded_at);

CREATE TABLE IF NOT EXISTS briefing_leads (
  id TEXT NOT NULL PRIMARY KEY,
  requester_email TEXT NOT NULL,
  colleague_email TEXT,
  message TEXT,
  source_path TEXT,
  kind TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_briefing_leads_requester_email ON briefing_leads (requester_email);
CREATE INDEX IF NOT EXISTS idx_briefing_leads_colleague_email ON briefing_leads (colleague_email);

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

CREATE TABLE IF NOT EXISTS wire_provisioning_intakes (
  id TEXT NOT NULL PRIMARY KEY,
  corporate_email TEXT NOT NULL,
  entity_name TEXT NOT NULL,
  tier_id TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'PENDING_WIRE_TRANSFER',
  msa_checkout_id TEXT,
  request_ip TEXT,
  user_agent TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_wire_provisioning_intakes_status ON wire_provisioning_intakes (status);
CREATE INDEX IF NOT EXISTS idx_wire_provisioning_intakes_tier ON wire_provisioning_intakes (tier_id);
