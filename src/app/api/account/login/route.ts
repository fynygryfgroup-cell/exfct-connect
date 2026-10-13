import { verifyPassword } from "@/lib/accounts/crypto";
import { field, normalEmail, readBody, reply } from "@/lib/accounts/http";
import { mailLink } from "@/lib/accounts/links";
import { sameOriginJson, startSession } from "@/lib/accounts/session";
import { isLocked, orgById, recentTokenCount, recordLoginFailure, recordLoginSuccess, userByEmail } from "@/lib/accounts/store";
import { getWebClientBaseUrl } from "@/lib/rtfct-connect";

export const runtime = "edge";

// Unknown emails still pay for one PBKDF2 run, so timing does not reveal who has an account.
const DECOY = "pbkdf2-sha256$100000$AAAAAAAAAAAAAAAAAAAAAA==$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=";

export async function POST(request: Request): Promise<Response> {
  if (!sameOriginJson(request)) return reply({ error: "forbidden" }, 403);
  const body = await readBody(request);
  if (!body) return reply({ error: "invalid_json" }, 400);
  const email = normalEmail(field(body, "email", 254)) ?? "";
  const password = typeof body.password === "string" ? body.password.slice(0, 256) : "";

  const user = email ? await userByEmail(email) : null;
  if (user && isLocked(user)) return reply({ error: "locked_try_later" }, 429);
  const ok = await verifyPassword(password, user?.passwordHash ?? DECOY);
  if (!user || !user.passwordHash || user.disabledAt || !ok) {
    if (user && !ok) await recordLoginFailure(user);
    return reply({ error: "wrong_email_or_password" }, 401);
  }
  await recordLoginSuccess(user.id);

  if (!user.emailVerifiedAt) {
    const org = await orgById(user.orgId);
    if (org && (await recentTokenCount(user.id, "verify", 10 * 60_000)) === 0) {
      await mailLink("verify_email", user, org, getWebClientBaseUrl(request));
    }
    return reply({ error: "email_unverified" }, 403);
  }

  await startSession(user.id, !user.totpSecret);
  return reply({ ok: true, secondFactor: Boolean(user.totpSecret) });
}
