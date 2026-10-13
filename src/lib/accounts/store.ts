import { prisma } from "@/lib/prisma";

export type Role = "admin" | "reviewer" | "viewer";

export type AccountUser = {
  id: string;
  orgId: string;
  email: string;
  name: string;
  role: Role;
  passwordHash: string | null;
  emailVerifiedAt: string | null;
  totpSecret: string | null;
  failedLogins: number;
  lockedUntil: string | null;
  disabledAt: string | null;
};

export type AccountOrg = { id: string; name: string; domain: string; interceptorTenantId: string | null };

type UserRow = {
  id: string;
  org_id: string;
  email: string;
  name: string;
  role: Role;
  password_hash: string | null;
  email_verified_at: string | null;
  totp_secret: string | null;
  failed_logins: number;
  locked_until: string | null;
  disabled_at: string | null;
};

type OrgRow = { id: string; name: string; domain: string; interceptor_tenant_id: string | null };

import { LOCK_AFTER, LOCK_MINUTES } from "@/lib/accounts/policy";

export { isLocked } from "@/lib/accounts/policy";

function user(row: UserRow | undefined): AccountUser | null {
  if (!row) return null;
  return {
    id: row.id,
    orgId: row.org_id,
    email: row.email,
    name: row.name,
    role: row.role,
    passwordHash: row.password_hash,
    emailVerifiedAt: row.email_verified_at,
    totpSecret: row.totp_secret,
    failedLogins: Number(row.failed_logins),
    lockedUntil: row.locked_until,
    disabledAt: row.disabled_at,
  };
}

function org(row: OrgRow | undefined): AccountOrg | null {
  return row ? { id: row.id, name: row.name, domain: row.domain, interceptorTenantId: row.interceptor_tenant_id } : null;
}

const now = (): string => new Date().toISOString();

export async function orgByDomain(domain: string): Promise<AccountOrg | null> {
  const rows = await prisma.$queryRaw<OrgRow[]>`SELECT * FROM account_orgs WHERE domain = ${domain}`;
  return org(rows[0]);
}

export async function orgById(id: string): Promise<AccountOrg | null> {
  const rows = await prisma.$queryRaw<OrgRow[]>`SELECT * FROM account_orgs WHERE id = ${id}`;
  return org(rows[0]);
}

export async function userByEmail(email: string): Promise<AccountUser | null> {
  const rows = await prisma.$queryRaw<UserRow[]>`SELECT * FROM account_users WHERE email = ${email}`;
  return user(rows[0]);
}

export async function userById(id: string): Promise<AccountUser | null> {
  const rows = await prisma.$queryRaw<UserRow[]>`SELECT * FROM account_users WHERE id = ${id}`;
  return user(rows[0]);
}

/** The first account on a domain founds the org as its admin; later people are invited by an admin. */
export async function createFoundingAdmin(input: {
  company: string;
  domain: string;
  email: string;
  name: string;
  passwordHash: string;
}): Promise<{ user: AccountUser; org: AccountOrg } | null> {
  const orgId = crypto.randomUUID();
  const userId = crypto.randomUUID();
  const at = now();
  const inserted = await prisma.$executeRaw`
    INSERT OR IGNORE INTO account_orgs (id, name, domain, created_at)
    VALUES (${orgId}, ${input.company}, ${input.domain}, ${at})`;
  if (inserted === 0) return null;
  await prisma.$executeRaw`
    INSERT INTO account_users (id, org_id, email, name, role, password_hash, created_at)
    VALUES (${userId}, ${orgId}, ${input.email}, ${input.name}, 'admin', ${input.passwordHash}, ${at})`;
  return {
    user: (await userById(userId))!,
    org: { id: orgId, name: input.company, domain: input.domain, interceptorTenantId: null },
  };
}

export async function inviteMember(orgId: string, email: string, name: string, role: Role): Promise<AccountUser | null> {
  const id = crypto.randomUUID();
  const inserted = await prisma.$executeRaw`
    INSERT OR IGNORE INTO account_users (id, org_id, email, name, role, created_at)
    VALUES (${id}, ${orgId}, ${email}, ${name}, ${role}, ${now()})`;
  return inserted === 0 ? null : userById(id);
}

export async function listMembers(orgId: string): Promise<AccountUser[]> {
  const rows = await prisma.$queryRaw<UserRow[]>`
    SELECT * FROM account_users WHERE org_id = ${orgId} ORDER BY created_at`;
  return rows.map((r) => user(r)!);
}

export async function recordLoginFailure(u: AccountUser): Promise<void> {
  const failed = u.failedLogins + 1;
  const lockedUntil = failed >= LOCK_AFTER ? new Date(Date.now() + LOCK_MINUTES * 60_000).toISOString() : null;
  await prisma.$executeRaw`
    UPDATE account_users SET failed_logins = ${lockedUntil ? 0 : failed}, locked_until = ${lockedUntil}
    WHERE id = ${u.id}`;
}

export async function recordLoginSuccess(userId: string): Promise<void> {
  await prisma.$executeRaw`UPDATE account_users SET failed_logins = 0, locked_until = NULL WHERE id = ${userId}`;
}

export async function markEmailVerified(userId: string): Promise<void> {
  await prisma.$executeRaw`
    UPDATE account_users SET email_verified_at = COALESCE(email_verified_at, ${now()}) WHERE id = ${userId}`;
}

export async function setPassword(userId: string, passwordHash: string): Promise<void> {
  await prisma.$executeRaw`
    UPDATE account_users SET password_hash = ${passwordHash}, failed_logins = 0, locked_until = NULL
    WHERE id = ${userId}`;
}

export async function setOrgTenant(orgId: string, tenantId: string): Promise<void> {
  await prisma.$executeRaw`
    UPDATE account_orgs SET interceptor_tenant_id = COALESCE(interceptor_tenant_id, ${tenantId}) WHERE id = ${orgId}`;
}

export async function insertToken(tokenHash: string, userId: string, kind: "verify" | "reset" | "invite", ttlMs: number): Promise<string> {
  const expiresAt = new Date(Date.now() + ttlMs).toISOString();
  await prisma.$executeRaw`
    INSERT INTO account_tokens (token_hash, user_id, kind, created_at, expires_at)
    VALUES (${tokenHash}, ${userId}, ${kind}, ${now()}, ${expiresAt})`;
  return expiresAt;
}

export async function peekToken(tokenHash: string, kinds: readonly string[]): Promise<{ userId: string } | null> {
  const rows = await prisma.$queryRaw<{ user_id: string; kind: string }[]>`
    SELECT user_id, kind FROM account_tokens
    WHERE token_hash = ${tokenHash} AND used_at IS NULL AND expires_at > ${now()}`;
  return rows[0] && kinds.includes(rows[0].kind) ? { userId: rows[0].user_id } : null;
}

/** Spends a one-time token atomically; a second use, an expired token or the wrong kind returns null. */
export async function spendToken(tokenHash: string, kinds: readonly string[]): Promise<{ userId: string; kind: string } | null> {
  const rows = await prisma.$queryRaw<{ user_id: string; kind: string }[]>`
    UPDATE account_tokens SET used_at = ${now()}
    WHERE token_hash = ${tokenHash} AND used_at IS NULL AND expires_at > ${now()}
    RETURNING user_id, kind`;
  const row = rows[0];
  return row && kinds.includes(row.kind) ? { userId: row.user_id, kind: row.kind } : null;
}

/** Recent unexpired tokens of a kind, used to stop a mailbox being flooded with links. */
export async function recentTokenCount(userId: string, kind: string, withinMs: number): Promise<number> {
  const since = new Date(Date.now() - withinMs).toISOString();
  const rows = await prisma.$queryRaw<{ n: number }[]>`
    SELECT COUNT(*) AS n FROM account_tokens WHERE user_id = ${userId} AND kind = ${kind} AND created_at > ${since}`;
  return Number(rows[0]?.n ?? 0);
}
