import { cookies, headers } from "next/headers";
import { prisma } from "@/lib/prisma";
import { randomToken, sha256Hex } from "@/lib/accounts/crypto";
import { cookieDomain, sameOriginJson } from "@/lib/accounts/http";
import { orgById, userById, type AccountUser } from "@/lib/accounts/store";

export { sameOriginJson } from "@/lib/accounts/http";

export const SESSION_COOKIE = "__Secure-rtfct-session";
const SESSION_MS = 14 * 24 * 60 * 60 * 1000;

export async function startSession(userId: string, secondFactorOk: boolean): Promise<void> {
  const token = randomToken();
  const expiresAt = new Date(Date.now() + SESSION_MS);
  await prisma.$executeRaw`
    INSERT INTO account_sessions (token_hash, user_id, second_factor_ok, created_at, expires_at)
    VALUES (${await sha256Hex(token)}, ${userId}, ${secondFactorOk ? 1 : 0}, ${new Date().toISOString()}, ${expiresAt.toISOString()})`;
  cookies().set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: true,
    sameSite: "lax",
    path: "/",
    domain: cookieDomain(headers().get("host")),
    expires: expiresAt,
  });
}

export type Session = { user: AccountUser; tokenHash: string; secondFactorOk: boolean };

export async function currentSession(): Promise<Session | null> {
  const token = cookies().get(SESSION_COOKIE)?.value ?? "";
  if (!/^[0-9a-f]{64}$/.test(token)) return null;
  const tokenHash = await sha256Hex(token);
  const rows = await prisma.$queryRaw<{ user_id: string; second_factor_ok: number }[]>`
    SELECT user_id, second_factor_ok FROM account_sessions
    WHERE token_hash = ${tokenHash} AND expires_at > ${new Date().toISOString()}`;
  if (!rows[0]) return null;
  const user = await userById(rows[0].user_id);
  if (!user || user.disabledAt) return null;
  return { user, tokenHash, secondFactorOk: Number(rows[0].second_factor_ok) === 1 };
}

export async function endSession(): Promise<void> {
  const token = cookies().get(SESSION_COOKIE)?.value ?? "";
  if (/^[0-9a-f]{64}$/.test(token)) {
    await prisma.$executeRaw`DELETE FROM account_sessions WHERE token_hash = ${await sha256Hex(token)}`;
  }
  cookies().set(SESSION_COOKIE, "", {
    httpOnly: true,
    secure: true,
    sameSite: "lax",
    path: "/",
    domain: cookieDomain(headers().get("host")),
    maxAge: 0,
  });
}

export async function endAllSessions(userId: string): Promise<void> {
  await prisma.$executeRaw`DELETE FROM account_sessions WHERE user_id = ${userId}`;
}

export type VerifiedSender = { name: string; email: string; company: string };

/** Mail sent in a person's name needs that person signed in with a verified address. */
export async function verifiedSender(request: Request): Promise<VerifiedSender | null> {
  if (!sameOriginJson(request)) return null;
  const session = await currentSession();
  if (!session?.user.emailVerifiedAt) return null;
  const org = await orgById(session.user.orgId);
  if (!org) return null;
  return { name: session.user.name, email: session.user.email, company: org.name };
}
