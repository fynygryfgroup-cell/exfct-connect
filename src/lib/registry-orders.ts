/**
 * Regulation Registry storefront: one checkout step. The buyer signs the Registry MSA by
 * clickwrap (typed name and title, checkbox, exact document sha256), pays by card through
 * the FYNYGRYF GROUP LLC Stripe platform as billing agent for CIVITAS GROUP LLC, and opens
 * their key once on the welcome page. Standard Enterprise pays by Mercury invoice instead (registry-billing.ts). The Registry API issues the key.
 */
import { prisma } from "@/lib/prisma";
import { hmacSha256Hex, sha256HexFromArrayBuffer } from "@/lib/edge-crypto";

export const sha256Text = (text: string): Promise<string> => sha256HexFromArrayBuffer(new TextEncoder().encode(text).buffer as ArrayBuffer);

export const REGISTRY_ENTITY = "regulation-registry";
export const REGISTRY_PRODUCT = "REGULATION_REGISTRY";
export const REGISTRY_INSTRUMENT = "REGISTRY_MSA";
export const REGISTRY_PLANS = {
  business: { tier: "business", name: "BUSINESS", goldStar: false },
  enterprise: { tier: "enterprise", name: "ENTERPRISE", goldStar: true },
} as const;
export const BUSINESS_LOOKUP_KEY = "registry-business-monthly";
export type RegistryPlan = keyof typeof REGISTRY_PLANS;
export const CLAIM_COOKIE = "registry-claim";
export const PORTAL_URL = "https://portal.regulation-registry.com";

export function connectUrl(): string {
  return (process.env.REGISTRY_CONNECT_URL?.trim() || "https://connect.regulation-registry.com").replace(/\/+$/, "");
}

/** Emailed once the first invoice is paid, so a buyer whose payment takes days can open the key from any browser. */
export async function claimLinkToken(orderId: string): Promise<string | null> {
  const secret = process.env.REGISTRY_CLAIM_LINK_SECRET?.trim();
  return secret ? hmacSha256Hex(secret, `registry-claim-link:${orderId}`) : null;
}

export function registryApi(): string {
  return (process.env.REGISTRY_API_URL?.trim() || "https://api.regulation-registry.com").replace(/\/+$/, "");
}
export function msaUrl(): string {
  return process.env.REGISTRY_MSA_URL?.trim() || "https://regulation-registry.com/legal/msa.md";
}

export type Msa = { text: string; sha256: string; version: string };

export function msaVersion(text: string): string {
  return /Version\s+([0-9][0-9.]*)/.exec(text)?.[1] ?? "unknown";
}

/** The exact bytes the buyer reads are the bytes hashed and recorded. */
export async function fetchMsa(fetchImpl: typeof fetch = fetch): Promise<Msa | null> {
  try {
    const res = await fetchImpl(msaUrl());
    if (!res.ok) return null;
    const text = await res.text();
    return { text, sha256: await sha256Text(text), version: msaVersion(text) };
  } catch {
    return null;
  }
}

/** Registry consumer names are lowercase letters, digits and dashes. */
export function consumerForDomain(domain: string): string {
  return domain.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 62) || "customer";
}

export type Signature = {
  signerName: string;
  signerTitle: string;
  company: string;
  email: string;
  signedAt: string;
  ip: string;
  userAgent: string;
  msaVersion: string;
  msaSha256: string;
};

/** The signed copy: the MSA bytes, any Order Form, then the signature record. */
export function signedCopy(msa: string, s: Signature, orderId: string, orderForm?: string): string {
  return `${msa.trimEnd()}

---
${orderForm ? `\n${orderForm.trimEnd()}\n\n---\n` : ""}
ELECTRONIC SIGNATURE RECORD

Order: ${orderId}
Agreement: Regulation Registry Master Services Agreement, version ${s.msaVersion}
Agreement sha256: ${s.msaSha256}
${orderForm ? "Order Form: included above\n" : ""}Customer: ${s.company}
Signed by: ${s.signerName}, ${s.signerTitle}
Email: ${s.email}
Signed at: ${s.signedAt}
IP address: ${s.ip}
Browser: ${s.userAgent}
`;
}

export type RegistryOrder = {
  id: string;
  plan: RegistryPlan;
  company: string;
  domain: string;
  signerName: string;
  signerTitle: string;
  email: string;
  msaVersion: string;
  msaSha256: string;
  signedSha256: string;
  r2Key: string;
  signedAt: string;
  state: "signed" | "paid";
  paymentRef: string | null;
  paidAt: string | null;
  claimHash: string;
  claimedAt: string | null;
  keyId: string | null;
  stripeSessionId?: string | null;
};

export async function ensureRegistryTables(): Promise<void> {
  await prisma.$executeRawUnsafe(`CREATE TABLE IF NOT EXISTS registry_orders (
    id TEXT PRIMARY KEY, plan TEXT NOT NULL, company TEXT NOT NULL, domain TEXT NOT NULL,
    signer_name TEXT NOT NULL, signer_title TEXT NOT NULL, email TEXT NOT NULL,
    msa_version TEXT NOT NULL, msa_sha256 TEXT NOT NULL, signed_sha256 TEXT NOT NULL, r2_key TEXT NOT NULL,
    signed_at TEXT NOT NULL, ip TEXT NOT NULL, user_agent TEXT NOT NULL,
    state TEXT NOT NULL DEFAULT 'signed', stripe_session_id TEXT, payment_ref TEXT, paid_at TEXT,
    claim_hash TEXT NOT NULL UNIQUE, claimed_at TEXT, key_id TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now')))`);
}

export async function insertRegistryOrder(o: RegistryOrder & { ip: string; userAgent: string }): Promise<void> {
  await ensureRegistryTables();
  await prisma.$executeRaw`
    INSERT INTO registry_orders (id, plan, company, domain, signer_name, signer_title, email, msa_version, msa_sha256, signed_sha256, r2_key, signed_at, ip, user_agent, claim_hash)
    VALUES (${o.id}, ${o.plan}, ${o.company}, ${o.domain}, ${o.signerName}, ${o.signerTitle}, ${o.email}, ${o.msaVersion}, ${o.msaSha256}, ${o.signedSha256}, ${o.r2Key}, ${o.signedAt}, ${o.ip}, ${o.userAgent}, ${o.claimHash})`;
}

export async function setRegistrySession(id: string, sessionId: string): Promise<void> {
  await prisma.$executeRaw`UPDATE registry_orders SET stripe_session_id = ${sessionId} WHERE id = ${id}`;
}

type Row = Record<string, unknown>;
/** The D1 adapter hands ISO-timestamp TEXT columns back from $queryRaw as Date objects; keep them as ISO strings. */
export const textOf = (v: unknown): string | null => (v == null ? null : v instanceof Date ? v.toISOString() : String(v));
export function toOrder(raw: Row): RegistryOrder {
  const r: Record<string, string | null> = Object.fromEntries(Object.entries(raw).map(([k, v]) => [k, textOf(v)]));
  return {
    id: r.id ?? "",
    plan: (r.plan ?? "business") as RegistryPlan,
    company: r.company ?? "",
    domain: r.domain ?? "",
    signerName: r.signer_name ?? "",
    signerTitle: r.signer_title ?? "",
    email: r.email ?? "",
    msaVersion: r.msa_version ?? "",
    msaSha256: r.msa_sha256 ?? "",
    signedSha256: r.signed_sha256 ?? "",
    r2Key: r.r2_key ?? "",
    signedAt: r.signed_at ?? "",
    state: r.state === "paid" ? "paid" : "signed",
    paymentRef: r.payment_ref ?? null,
    paidAt: r.paid_at ?? null,
    claimHash: r.claim_hash ?? "",
    claimedAt: r.claimed_at ?? null,
    keyId: r.key_id ?? null,
    stripeSessionId: r.stripe_session_id ?? null,
  };
}

/** Card-paid orders (Business, monthly Enterprise): their payment reference is the Stripe subscription. */
export async function paidCardOrders(): Promise<RegistryOrder[]> {
  await ensureRegistryTables();
  const rows = await prisma.$queryRaw<Row[]>`SELECT * FROM registry_orders WHERE state = 'paid' AND payment_ref LIKE 'sub_%'`;
  return rows.map(toOrder);
}

export async function getRegistryOrder(id: string): Promise<RegistryOrder | null> {
  await ensureRegistryTables();
  const rows = await prisma.$queryRaw<Row[]>`SELECT * FROM registry_orders WHERE id = ${id}`;
  return rows[0] ? toOrder(rows[0]) : null;
}

/** Guarded on state, so a redelivered webhook never pays an order twice. */
export async function markRegistryPaid(id: string, ref: string): Promise<boolean> {
  await ensureRegistryTables();
  const changed = await prisma.$executeRaw`
    UPDATE registry_orders SET state = 'paid', payment_ref = ${ref}, paid_at = ${new Date().toISOString()}
    WHERE id = ${id} AND state = 'signed'`;
  return Number(changed) > 0;
}

export async function spendRegistryClaim(id: string, claimHash: string): Promise<boolean> {
  const changed = await prisma.$executeRaw`
    UPDATE registry_orders SET claimed_at = ${new Date().toISOString()}
    WHERE id = ${id} AND claim_hash = ${claimHash} AND state = 'paid' AND claimed_at IS NULL`;
  return Number(changed) > 0;
}

export async function reopenRegistryClaim(id: string): Promise<void> {
  await prisma.$executeRaw`UPDATE registry_orders SET claimed_at = NULL WHERE id = ${id} AND key_id IS NULL`;
}

export async function setRegistryKey(id: string, keyId: string): Promise<void> {
  await prisma.$executeRaw`UPDATE registry_orders SET key_id = ${keyId} WHERE id = ${id}`;
}

export type IssuedKey = { ok: true; keyId: string; key: string; tier: string } | { ok: false; error: string };

export async function issueRegistryKey(o: RegistryOrder, fetchImpl: typeof fetch = fetch): Promise<IssuedKey> {
  const token = process.env.REGISTRY_PROVISION_TOKEN?.trim();
  if (!token) return { ok: false, error: "registry_not_configured" };
  try {
    const res = await fetchImpl(`${registryApi()}/v1/provision/keys`, {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
      body: JSON.stringify({ billing_ref: o.id, consumer: consumerForDomain(o.domain), tier: REGISTRY_PLANS[o.plan].tier, gold_star: REGISTRY_PLANS[o.plan].goldStar, contact_email: o.email }),
    });
    if (res.status !== 201) return { ok: false, error: `registry:${res.status}` };
    const body = (await res.json()) as { key_id?: string; key?: string; tier?: string };
    return body.key && body.key_id ? { ok: true, keyId: body.key_id, key: body.key, tier: body.tier ?? REGISTRY_PLANS[o.plan].tier } : { ok: false, error: "registry:malformed" };
  } catch (err) {
    return { ok: false, error: `registry:${err instanceof Error ? err.message : "network"}` };
  }
}
