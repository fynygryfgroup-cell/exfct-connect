-- Tenant infrastructure on engagements (filled from the provisioner response),
-- the 150% overage clock, and engagement-scoped concierge knowledge.
ALTER TABLE engagements ADD COLUMN tenant_db_name TEXT;
ALTER TABLE engagements ADD COLUMN r2_vault_bucket TEXT;
ALTER TABLE engagements ADD COLUMN retention_days INTEGER NOT NULL DEFAULT 1095;
ALTER TABLE engagements ADD COLUMN overage_150_since TEXT;

CREATE TABLE IF NOT EXISTS knowledge_artifacts (
  id TEXT PRIMARY KEY,
  client_org_id TEXT NOT NULL REFERENCES client_orgs(id),
  engagement_id TEXT NOT NULL REFERENCES engagements(id),
  visibility TEXT NOT NULL DEFAULT 'INTERNAL' CHECK (visibility IN ('CLIENT_VISIBLE', 'INTERNAL')),
  kind TEXT NOT NULL,
  title TEXT NOT NULL,
  source_route TEXT NOT NULL,
  body TEXT NOT NULL,
  billing INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_knowledge_artifacts_scope ON knowledge_artifacts(engagement_id, visibility);
