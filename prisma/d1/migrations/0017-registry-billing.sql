-- Standard Enterprise on Mercury: cadence and term per order, and every invoice Connect issues.
CREATE TABLE IF NOT EXISTS registry_billing (
  order_id TEXT PRIMARY KEY, cadence TEXT NOT NULL, term_start TEXT NOT NULL, mercury_customer_id TEXT,
  status TEXT NOT NULL DEFAULT 'open', key_status TEXT NOT NULL DEFAULT 'active', portal_synced_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS registry_invoices (
  invoice_number TEXT PRIMARY KEY, order_id TEXT NOT NULL, kind TEXT NOT NULL, seq INTEGER NOT NULL,
  period_start TEXT NOT NULL, period_end TEXT NOT NULL, amount_cents INTEGER NOT NULL, quantity INTEGER NOT NULL DEFAULT 1,
  invoice_date TEXT NOT NULL, due_date TEXT NOT NULL, mercury_invoice_id TEXT, status TEXT NOT NULL DEFAULT 'pending',
  paid_at TEXT, notice_at TEXT, created_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (order_id, kind, seq)
);
