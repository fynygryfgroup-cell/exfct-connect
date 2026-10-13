import { randomToken, sha256Hex } from "@/lib/accounts/crypto";
import { sendAccountMail, type AccountMailKind } from "@/lib/accounts/mail";
import { insertToken, type AccountOrg, type AccountUser } from "@/lib/accounts/store";

const TTL: Record<AccountMailKind, { kind: "verify" | "reset" | "invite"; ms: number; path: string }> = {
  verify_email: { kind: "verify", ms: 24 * 3600_000, path: "/account/verify" },
  reset_password: { kind: "reset", ms: 3600_000, path: "/account/reset" },
  invite: { kind: "invite", ms: 7 * 24 * 3600_000, path: "/account/reset" },
};

/** The token rides in the URL fragment so it never reaches server logs or Referer headers. */
export async function mailLink(kind: AccountMailKind, user: AccountUser, org: AccountOrg, baseUrl: string, next?: string): Promise<boolean> {
  const t = TTL[kind];
  const token = randomToken();
  const expiresAt = await insertToken(await sha256Hex(token), user.id, t.kind, t.ms);
  const q = next ? `?next=${encodeURIComponent(next)}` : "";
  return sendAccountMail({
    kind,
    to: user.email,
    name: user.name,
    company: org.name,
    link: `${baseUrl}${t.path}${q}#${token}`,
    expiresAt,
  });
}
