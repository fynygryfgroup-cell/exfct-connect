-- Universal portal control plane (v1.0) and the reordered onboarding sequence:
--   plan_configured -> schedules_assembled -> libresign_executed
--     -> payment_captured -> provisioning_pending -> provisioned   (failed from any)

-- onboarding_deals was created lazily by the app (onboarding-store.ts); create it
-- here too so a fresh database can take the state migration below.
CREATE TABLE IF NOT EXISTS onboarding_deals (
  id TEXT NOT NULL PRIMARY KEY,
  plan_code TEXT NOT NULL,
  plan_name TEXT NOT NULL,
  amount_cents INTEGER NOT NULL,
  interval TEXT NOT NULL,
  connect_tier_id TEXT NOT NULL,
  white_label INTEGER NOT NULL DEFAULT 0,
  company TEXT NOT NULL,
  contact_name TEXT NOT NULL,
  contact_email TEXT NOT NULL,
  lead_json TEXT NOT NULL DEFAULT '{}',
  state TEXT NOT NULL DEFAULT 'plan_configured',
  libresign_file_id INTEGER,
  libresign_uuid TEXT,
  libresign_sign_request_uuid TEXT,
  lago_customer_id TEXT,
  lago_subscription_id TEXT,
  provision_status INTEGER,
  provision_response TEXT,
  error TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  interceptor_tenant_id TEXT,
  tribunal TEXT,
  tribunalcents INTEGER,
  access_claim_hash TEXT,
  access_claim_expires TEXT,
  access_claimed_at TEXT,
  account_org_id TEXT
);
CREATE INDEX IF NOT EXISTS idx_onboarding_deals_state ON onboarding_deals (state);

ALTER TABLE onboarding_deals ADD COLUMN options_json TEXT NOT NULL DEFAULT '{}';
ALTER TABLE onboarding_deals ADD COLUMN schedules_json TEXT NOT NULL DEFAULT '[]';
ALTER TABLE onboarding_deals ADD COLUMN payment_method TEXT;
ALTER TABLE onboarding_deals ADD COLUMN payment_ref TEXT;
ALTER TABLE onboarding_deals ADD COLUMN payment_captured_at TEXT;

-- Old -> new states. invoice_created deals keep their Lago ids and wait for payment.
UPDATE onboarding_deals SET state = 'plan_configured' WHERE state = 'lead_received';
UPDATE onboarding_deals SET state = 'schedules_assembled' WHERE state = 'signature_pending';
UPDATE onboarding_deals SET state = 'libresign_executed' WHERE state IN ('signature_complete', 'invoice_created');
-- Deals opened before schedules existed were signed as Order Form + MSA v2.6 only.
UPDATE onboarding_deals SET schedules_json = '["MSA-V2.6-ONLY"]' WHERE state <> 'plan_configured';

CREATE TABLE IF NOT EXISTS operating_entities (
  id TEXT PRIMARY KEY,
  legal_name TEXT NOT NULL,
  jurisdiction TEXT NOT NULL,
  address TEXT NOT NULL,
  brand_manifest_url TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
INSERT OR IGNORE INTO operating_entities (id, legal_name, jurisdiction, address)
VALUES ('civitas-group-llc', 'CIVITAS GROUP LLC', 'US-DE', '1501 Tulane Street, Houston, TX 77008');

CREATE TABLE IF NOT EXISTS client_orgs (
  id TEXT PRIMARY KEY,
  operating_entity_id TEXT NOT NULL REFERENCES operating_entities(id),
  name TEXT NOT NULL,
  domain TEXT NOT NULL UNIQUE,
  account_org_id TEXT,
  interceptor_tenant_id TEXT,
  lago_customer_id TEXT,
  stripe_customer_id TEXT,
  brand_manifest_json TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS org_memberships (
  id TEXT PRIMARY KEY,
  client_org_id TEXT NOT NULL REFERENCES client_orgs(id),
  email TEXT NOT NULL,
  account_user_id TEXT,
  role TEXT NOT NULL CHECK (role IN ('OWNER', 'DECISION_MAKER', 'ADMIN', 'MEMBER', 'VIEWER')),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (client_org_id, email)
);
CREATE INDEX IF NOT EXISTS idx_org_memberships_email ON org_memberships(email);

CREATE TABLE IF NOT EXISTS engagements (
  id TEXT PRIMARY KEY,
  client_org_id TEXT NOT NULL REFERENCES client_orgs(id),
  operating_entity_id TEXT NOT NULL REFERENCES operating_entities(id),
  deal_id TEXT UNIQUE,
  product TEXT NOT NULL DEFAULT 'RTFCT',
  plan_code TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'PENDING'
    CHECK (status IN ('PENDING', 'ACTIVE', 'LITIGATION_HOLD', 'SUSPENDED', 'TERMINATED')),
  hold_previous_status TEXT,
  hold_set_by TEXT,
  hold_set_at TEXT,
  hold_reason TEXT,
  started_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_engagements_org ON engagements(client_org_id);

CREATE TABLE IF NOT EXISTS executed_agreements (
  id TEXT PRIMARY KEY,
  engagement_id TEXT REFERENCES engagements(id),
  client_org_id TEXT REFERENCES client_orgs(id),
  deal_id TEXT NOT NULL UNIQUE,
  instrument TEXT NOT NULL,
  schedules_json TEXT NOT NULL DEFAULT '[]',
  pricing_schedule_version TEXT NOT NULL,
  libresign_envelope_id TEXT NOT NULL,
  libresign_file_id INTEGER,
  r2_key TEXT NOT NULL,
  sha256 TEXT NOT NULL,
  byte_size INTEGER NOT NULL,
  signer_name TEXT NOT NULL,
  signer_email TEXT NOT NULL,
  executed_at TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_executed_agreements_org ON executed_agreements(client_org_id);

CREATE TABLE IF NOT EXISTS action_items (
  id TEXT PRIMARY KEY,
  client_org_id TEXT NOT NULL REFERENCES client_orgs(id),
  engagement_id TEXT REFERENCES engagements(id),
  deal_id TEXT,
  kind TEXT NOT NULL,
  title TEXT NOT NULL,
  detail TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN', 'DONE', 'DISMISSED')),
  assignee_role TEXT,
  due_at TEXT,
  completed_by TEXT,
  completed_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (deal_id, kind)
);
CREATE INDEX IF NOT EXISTS idx_action_items_org ON action_items(client_org_id, status);
