import { field, normalEmail, readBody, reply } from "@/lib/accounts/http";
import { mailLink } from "@/lib/accounts/links";
import { sameOriginJson } from "@/lib/accounts/session";
import { orgById, recentTokenCount, userByEmail } from "@/lib/accounts/store";
import { getWebClientBaseUrl } from "@/lib/rtfct-connect";

export const runtime = "edge";

/** Always answers the same way, so the form cannot be used to test which emails have accounts. */
export async function POST(request: Request): Promise<Response> {
  if (!sameOriginJson(request)) return reply({ error: "forbidden" }, 403);
  const body = await readBody(request);
  const email = body ? normalEmail(field(body, "email", 254)) : null;
  const user = email ? await userByEmail(email) : null;
  if (user && !user.disabledAt && (await recentTokenCount(user.id, "reset", 15 * 60_000)) < 3) {
    const org = await orgById(user.orgId);
    if (org) await mailLink("reset_password", user, org, getWebClientBaseUrl(request));
  }
  return reply({ ok: true });
}
