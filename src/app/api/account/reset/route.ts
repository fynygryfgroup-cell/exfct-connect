import { hashPassword, passwordProblem, sha256Hex } from "@/lib/accounts/crypto";
import { readBody, reply } from "@/lib/accounts/http";
import { endAllSessions, sameOriginJson, startSession } from "@/lib/accounts/session";
import { markEmailVerified, peekToken, setPassword, spendToken, userById } from "@/lib/accounts/store";

export const runtime = "edge";

const KINDS = ["reset", "invite"] as const;

/** Serves both password resets and team invites: either link proves the mailbox. */
export async function POST(request: Request): Promise<Response> {
  if (!sameOriginJson(request)) return reply({ error: "forbidden" }, 403);
  const body = await readBody(request);
  const token = typeof body?.token === "string" ? body.token : "";
  const password = typeof body?.password === "string" ? body.password : "";
  if (!/^[0-9a-f]{64}$/.test(token)) return reply({ error: "invalid_link" }, 400);

  const tokenHash = await sha256Hex(token);
  const pending = await peekToken(tokenHash, KINDS);
  const user = pending ? await userById(pending.userId) : null;
  if (!user || user.disabledAt) return reply({ error: "link_used_or_expired" }, 410);
  // Checked before the link is spent, so a rejected password does not burn it.
  const weak = passwordProblem(password, user.email);
  if (weak) return reply({ error: weak }, 400);
  if (!(await spendToken(tokenHash, KINDS))) return reply({ error: "link_used_or_expired" }, 410);

  await setPassword(user.id, await hashPassword(password));
  await markEmailVerified(user.id);
  await endAllSessions(user.id);
  await startSession(user.id, !user.totpSecret);
  return reply({ ok: true, secondFactor: Boolean(user.totpSecret) });
}
