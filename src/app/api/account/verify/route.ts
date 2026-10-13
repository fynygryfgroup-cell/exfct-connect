import { sha256Hex } from "@/lib/accounts/crypto";
import { readBody, reply } from "@/lib/accounts/http";
import { sameOriginJson, startSession } from "@/lib/accounts/session";
import { markEmailVerified, recordLoginSuccess, spendToken, userById } from "@/lib/accounts/store";

export const runtime = "edge";

export async function POST(request: Request): Promise<Response> {
  if (!sameOriginJson(request)) return reply({ error: "forbidden" }, 403);
  const body = await readBody(request);
  const token = typeof body?.token === "string" ? body.token : "";
  if (!/^[0-9a-f]{64}$/.test(token)) return reply({ error: "invalid_link" }, 400);
  const spent = await spendToken(await sha256Hex(token), ["verify"]);
  const user = spent ? await userById(spent.userId) : null;
  if (!user || user.disabledAt) return reply({ error: "link_used_or_expired" }, 410);
  await markEmailVerified(user.id);
  await recordLoginSuccess(user.id);
  // The mailbox proves the email, not the person: a 2-step account still needs its second factor.
  await startSession(user.id, !user.totpSecret);
  return reply({ ok: true, secondFactor: Boolean(user.totpSecret) });
}
