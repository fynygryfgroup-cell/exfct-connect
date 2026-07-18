-- PRO-CRM — organizational matrix on connect executions + categorical trend store (Fault Line Reports)
-- Note: connect_tenant_id / connect_tenant_api_key may already exist from earlier runtime DDL; omit here to avoid duplicate-column migration failures.
ALTER TABLE connect_msa_executions ADD COLUMN signatory_email TEXT;
ALTER TABLE connect_msa_executions ADD COLUMN project_lead_email TEXT;
ALTER TABLE connect_msa_executions ADD COLUMN ciso_email TEXT;
ALTER TABLE connect_msa_executions ADD COLUMN ap_email TEXT;
ALTER TABLE connect_msa_executions ADD COLUMN route_instant_alerts INTEGER NOT NULL DEFAULT 1;
ALTER TABLE connect_msa_executions ADD COLUMN route_monthly_summaries INTEGER NOT NULL DEFAULT 1;
ALTER TABLE connect_msa_executions ADD COLUMN route_billing INTEGER NOT NULL DEFAULT 1;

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
