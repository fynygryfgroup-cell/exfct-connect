-- rtfct-factory-db. Apply: npx wrangler d1 execute rtfct-factory-db --remote --file schema.sql
CREATE TABLE IF NOT EXISTS vault (
  tenant        TEXT PRIMARY KEY,
  bucket        TEXT NOT NULL,
  tenantdb      TEXT NOT NULL,
  tenantdbid    TEXT NOT NULL,
  retentiondays INTEGER NOT NULL,
  cursor        INTEGER NOT NULL DEFAULT 0,
  lastsha256    TEXT,
  copied        INTEGER NOT NULL DEFAULT 0,
  lastrun       TEXT,
  lasterror     TEXT,
  created       TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS hold (
  tenant TEXT NOT NULL,
  ref    TEXT NOT NULL,
  reason TEXT NOT NULL,
  setby  TEXT NOT NULL,
  setat  TEXT NOT NULL,
  PRIMARY KEY (tenant, ref)
);
