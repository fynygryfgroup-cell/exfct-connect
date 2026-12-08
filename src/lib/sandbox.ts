/**
 * 10-Day Isolated Sandbox: a free Clearance tenant for one corporate domain.
 *
 *   pending -> activating -> active (240 h) -> read_only (24 h grace) -> purged
 *
 * A domain gets one sandbox, ever. Each request gets its own link, so a request
 * cannot cancel another; the first link activated uses up the domain.
 * Read-only suspends the tenant, so its key stops passing traffic while nothing
 * is deleted; purge then replaces the key with one nobody holds.
 */
import { prisma } from "@/lib/prisma";
import { claimTokenHash, ensureTenant, issueTenantKey, newClaimToken, suspendTenant } from "@/lib/interceptor-tenant";
import { tenantDomainFromEmail } from "@/lib/tenant-domain";

export const SANDBOX = {
  hours: 240,
  readOnlyGraceHours: 24,
  verifyHours: 24,
  maxAgents: 2,
  includedRequests: 50_000,
  includedTokens: 5_000_000,
  includedRegistryChecks: 10_000,
} as const;

const HOUR = 3600000;

export type SandboxState = "pending" | "activating" | "active" | "read_only" | "purged";

export type SandboxWindow = { activatedAt: string; expiresAt: string; graceEndsAt: string };

export function sandboxWindow(now: Date): SandboxWindow {
  const t = now.getTime();
  return {
    activatedAt: now.toISOString(),
    expiresAt: new Date(t + SANDBOX.hours * HOUR).toISOString(),
    graceEndsAt: new Date(t + (SANDBOX.hours + SANDBOX.readOnlyGraceHours) * HOUR).toISOString(),
  };
}

async function sha256Hex(value: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

/** `sbx-<domain slug>-<8 hex>`: within Clearance's 3-40 character tenant id rule. */
export async function sandboxTenantId(domain: string): Promise<string> {
  const slug = domain.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 24).replace(/-+$/, "") || "client";
  return `sbx-${slug}-${(await sha256Hex(`sandbox:${domain}`)).slice(0, 8)}`;
}

export async function ensureSandboxTable(): Promise<void> {
  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS sandbox_trials (
      id TEXT PRIMARY KEY, domain TEXT NOT NULL, email TEXT NOT NULL, name TEXT NOT NULL, company TEXT NOT NULL,
      state TEXT NOT NULL DEFAULT 'pending', verify_hash TEXT NOT NULL UNIQUE, verify_expires TEXT NOT NULL,
      tenant_id TEXT, activated_at TEXT, expires_at TEXT, grace_ends_at TEXT, purged_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    )
  `);
  await prisma.$executeRawUnsafe(`CREATE INDEX IF NOT EXISTS idx_sandbox_trials_domain ON sandbox_trials (domain)`);
  await prisma.$executeRawUnsafe(`CREATE UNIQUE INDEX IF NOT EXISTS idx_sandbox_trials_domain_once ON sandbox_trials (domain) WHERE state <> 'pending'`);
}

type Row = {
  id: string; domain: string; email: string; name: string; company: string; state: SandboxState;
  verify_expires: string; tenant_id: string | null; expires_at: string | null; grace_ends_at: string | null;
};

export type SandboxRequest =
  | { ok: true; token: string; domain: string }
  | { ok: false; error: "corporate_email_required" | "domain_used" };

/** Opens (or, while still unverified, re-sends) the sandbox for the email's domain. */
export async function requestSandbox(input: { name: string; email: string; company: string }, now = new Date()): Promise<SandboxRequest> {
  const email = input.email.trim().toLowerCase();
  const domain = tenantDomainFromEmail(email);
  if (!domain) return { ok: false, error: "corporate_email_required" };
  await ensureSandboxTable();
  const token = newClaimToken();
  const hash = await claimTokenHash(token);
  const verifyExpires = new Date(now.getTime() + SANDBOX.verifyHours * HOUR).toISOString();
  const used = (await prisma.$queryRaw<{ id: string }[]>`SELECT id FROM sandbox_trials WHERE domain = ${domain} AND state <> 'pending' LIMIT 1`)[0];
  if (used) return { ok: false, error: "domain_used" };
  await prisma.$executeRaw`
    INSERT INTO sandbox_trials (id, domain, email, name, company, verify_hash, verify_expires)
    VALUES (${`sbx-${crypto.randomUUID()}`}, ${domain}, ${email}, ${input.name}, ${input.company}, ${hash}, ${verifyExpires})`;
  return { ok: true, token, domain };
}

export type SandboxActivation =
  | ({ ok: true; tenantId: string; key: string; company: string; email: string } & SandboxWindow)
  | { ok: false; error: "link_used_or_expired" | "domain_used" | "issue_failed_retry" };

/** Verification link opened: claims the row, creates the tenant and shows its key once. */
export async function activateSandbox(token: string, now = new Date()): Promise<SandboxActivation> {
  await ensureSandboxTable();
  const hash = await claimTokenHash(token);
  const row = (await prisma.$queryRaw<Row[]>`SELECT * FROM sandbox_trials WHERE verify_hash = ${hash} LIMIT 1`)[0];
  if (!row || row.state !== "pending" || row.verify_expires <= now.toISOString()) return { ok: false, error: "link_used_or_expired" };
  let claimed: number;
  try {
    claimed = Number(await prisma.$executeRaw`UPDATE sandbox_trials SET state = 'activating' WHERE id = ${row.id} AND state = 'pending'`);
  } catch {
    // The one-per-domain index: another request for this domain was activated first.
    return { ok: false, error: "domain_used" };
  }
  if (claimed === 0) return { ok: false, error: "link_used_or_expired" };
  const release = () => prisma.$executeRaw`UPDATE sandbox_trials SET state = 'pending' WHERE id = ${row.id} AND state = 'activating'`;
  const tenantId = await sandboxTenantId(row.domain);
  // Sandbox caps: at 100 % of any meter Clearance alerts and Connect pauses the tenant (read-only).
  const tenant = await ensureTenant(tenantId, `${row.company} (Sandbox)`, undefined, false, {
    requests: SANDBOX.includedRequests,
    tokens: SANDBOX.includedTokens,
    registry: SANDBOX.includedRegistryChecks,
  });
  const issued = tenant.ok ? await issueTenantKey(tenantId) : null;
  if (!issued?.ok) {
    await release();
    return { ok: false, error: "issue_failed_retry" };
  }
  const w = sandboxWindow(now);
  await prisma.$executeRaw`
    UPDATE sandbox_trials SET state = 'active', tenant_id = ${tenantId}, activated_at = ${w.activatedAt},
      expires_at = ${w.expiresAt}, grace_ends_at = ${w.graceEndsAt}
    WHERE id = ${row.id}`;
  return { ok: true, tenantId, key: issued.key, company: row.company, email: row.email, ...w };
}

/** Scheduled: expired sandboxes go read-only, and purge once the grace period ends. */
export async function sweepSandboxes(now = new Date()): Promise<{ readOnly: number; purged: number; failed: number }> {
  await ensureSandboxTable();
  const at = now.toISOString();
  const due = await prisma.$queryRaw<Row[]>`
    SELECT * FROM sandbox_trials
    WHERE (state = 'active' AND expires_at <= ${at}) OR (state = 'read_only' AND grace_ends_at <= ${at})
    LIMIT 100`;
  let readOnly = 0;
  let purged = 0;
  let failed = 0;
  for (const row of due) {
    if (!row.tenant_id) continue;
    if (row.state === "active") {
      if ((await suspendTenant(row.tenant_id)).ok) {
        await prisma.$executeRaw`UPDATE sandbox_trials SET state = 'read_only' WHERE id = ${row.id} AND state = 'active'`;
        readOnly++;
      } else failed++;
      continue;
    }
    // The fresh key is dropped on purpose: no one can use the tenant again.
    const suspended = await suspendTenant(row.tenant_id);
    const rotated = await issueTenantKey(row.tenant_id);
    if (suspended.ok && rotated.ok) {
      await prisma.$executeRaw`UPDATE sandbox_trials SET state = 'purged', purged_at = ${at} WHERE id = ${row.id} AND state = 'read_only'`;
      purged++;
    } else failed++;
  }
  return { readOnly, purged, failed };
}
