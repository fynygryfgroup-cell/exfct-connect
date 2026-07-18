-- Wholesale Sub-Vault add-on fields for Sovereign Vault Service Schedule / Stripe totals
ALTER TABLE connect_msa_executions ADD COLUMN wholesale_sub_vault_count INTEGER NOT NULL DEFAULT 0;
ALTER TABLE connect_msa_executions ADD COLUMN annual_commitment_cents INTEGER NOT NULL DEFAULT 0;
