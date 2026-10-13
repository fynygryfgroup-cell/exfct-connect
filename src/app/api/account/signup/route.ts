import { hashPassword, passwordProblem } from "@/lib/accounts/crypto";
import { field, normalEmail, readBody, reply, safeNext } from "@/lib/accounts/http";
import { mailLink } from "@/lib/accounts/links";
import { sameOriginJson } from "@/lib/accounts/session";
import { createFoundingAdmin, orgByDomain, userByEmail } from "@/lib/accounts/store";
import { recordFunnelEvent } from "@/lib/funnel";
import { getWebClientBaseUrl } from "@/lib/rtfct-connect";
import { tenantDomainFromEmail } from "@/lib/tenant-domain";

export const runtime = "edge";

export async function POST(request: Request): Promise<Response> {
  if (!sameOriginJson(request)) return reply({ error: "forbidden" }, 403);
  const body = await readBody(request);
  if (!body) return reply({ error: "invalid_json" }, 400);

  const company = field(body, "company", 120);
  const name = field(body, "name", 120);
  const email = normalEmail(field(body, "email", 254));
  const password = typeof body.password === "string" ? body.password : "";
  if (!company || !name || !email) return reply({ error: "validation_failed" }, 400);

  const domain = tenantDomainFromEmail(email);
  if (!domain) return reply({ error: "corporate_email_required" }, 400);
  const weak = passwordProblem(password, email);
  if (weak) return reply({ error: weak }, 400);

  if (await userByEmail(email)) return reply({ error: "account_exists" }, 409);
  if (await orgByDomain(domain)) return reply({ error: "org_exists" }, 409);

  const created = await createFoundingAdmin({ company, domain, email, name, passwordHash: await hashPassword(password) });
  if (!created) return reply({ error: "org_exists" }, 409);

  const sent = await mailLink("verify_email", created.user, created.org, getWebClientBaseUrl(request), safeNext(body.next));
  await recordFunnelEvent({ kind: "account_created", company, contactEmail: email, detail: { orgId: created.org.id, mailed: sent } });
  return reply({ ok: true, mailed: sent }, 201);
}
