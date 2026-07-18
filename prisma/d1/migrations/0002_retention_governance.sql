-- T07-PRTFCT-VLT-RETENTION: additive lifecycle + legal hold + audit detail (Sovereignty / CO SB 24-205).

ALTER TABLE artifacts ADD COLUMN legal_hold INTEGER NOT NULL DEFAULT 0;
ALTER TABLE artifacts ADD COLUMN hold_reason TEXT;
ALTER TABLE artifacts ADD COLUMN purge_eligible_at INTEGER;
ALTER TABLE artifacts ADD COLUMN last_integrity_check_at INTEGER;
ALTER TABLE artifacts ADD COLUMN integrity_status TEXT NOT NULL DEFAULT 'VALID';

UPDATE artifacts
SET purge_eligible_at = retention_expires_at + 86400
WHERE purge_eligible_at IS NULL;

ALTER TABLE access_logs ADD COLUMN detail TEXT;

CREATE INDEX IF NOT EXISTS idx_artifacts_purge_lookup
ON artifacts (purge_eligible_at, legal_hold)
WHERE legal_hold = 0;
