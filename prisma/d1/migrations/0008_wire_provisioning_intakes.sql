-- Wire transfer provisioning intake (post-Stripe); Order Form / ledger deferred until FUNDS_CLEARED (manual ops).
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
