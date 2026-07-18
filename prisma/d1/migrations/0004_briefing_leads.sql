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
