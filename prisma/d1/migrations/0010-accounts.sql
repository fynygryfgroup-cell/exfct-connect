-- First-party customer accounts shared by connect.rtfct.net and portal.rtfct.net.
CREATE TABLE IF NOT EXISTS account_orgs (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  domain TEXT NOT NULL UNIQUE,
  interceptor_tenant_id TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS account_users (
  id TEXT PRIMARY KEY,
  org_id TEXT NOT NULL REFERENCES account_orgs(id),
  email TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('admin', 'reviewer', 'viewer')),
  password_hash TEXT,
  email_verified_at TEXT,
  totp_secret TEXT,
  failed_logins INTEGER NOT NULL DEFAULT 0,
  locked_until TEXT,
  disabled_at TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_account_users_org ON account_users(org_id);

-- Only SHA-256 digests of session and one-time tokens are stored.
CREATE TABLE IF NOT EXISTS account_sessions (
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES account_users(id),
  second_factor_ok INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_account_sessions_user ON account_sessions(user_id);

CREATE TABLE IF NOT EXISTS account_tokens (
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES account_users(id),
  kind TEXT NOT NULL CHECK (kind IN ('verify', 'reset', 'invite')),
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  used_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_account_tokens_user ON account_tokens(user_id, kind);

CREATE TABLE IF NOT EXISTS account_passkeys (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES account_users(id),
  public_key TEXT NOT NULL,
  counter INTEGER NOT NULL DEFAULT 0,
  transports TEXT NOT NULL DEFAULT '[]',
  label TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  last_used_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_account_passkeys_user ON account_passkeys(user_id);
