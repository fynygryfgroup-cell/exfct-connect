-- Regulation Registry storefront orders: clickwrap MSA signature, Stripe payment, one-time key claim.
CREATE TABLE IF NOT EXISTS registry_orders (
  id TEXT PRIMARY KEY, plan TEXT NOT NULL, company TEXT NOT NULL, domain TEXT NOT NULL,
  signer_name TEXT NOT NULL, signer_title TEXT NOT NULL, email TEXT NOT NULL,
  msa_version TEXT NOT NULL, msa_sha256 TEXT NOT NULL, signed_sha256 TEXT NOT NULL, r2_key TEXT NOT NULL,
  signed_at TEXT NOT NULL, ip TEXT NOT NULL, user_agent TEXT NOT NULL,
  state TEXT NOT NULL DEFAULT 'signed', stripe_session_id TEXT, payment_ref TEXT, paid_at TEXT,
  claim_hash TEXT NOT NULL UNIQUE, claimed_at TEXT, key_id TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
