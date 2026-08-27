CREATE TABLE IF NOT EXISTS funnel_events (
  id TEXT PRIMARY KEY,
  deal_id TEXT,
  kind TEXT NOT NULL,
  plan_code TEXT,
  company TEXT,
  contact_email TEXT,
  amount_cents INTEGER,
  detail_json TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_funnel_events_created ON funnel_events(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_funnel_events_deal ON funnel_events(deal_id);
