import { reply } from "@/lib/accounts/http";
import { currentSession } from "@/lib/accounts/session";
import { orgById } from "@/lib/accounts/store";

export const runtime = "edge";

export async function GET(): Promise<Response> {
  const session = await currentSession();
  if (!session) return reply({ error: "signed_out" }, 401);
  const { user } = session;
  const org = await orgById(user.orgId);
  return reply({
    user: { email: user.email, name: user.name, role: user.role, verified: Boolean(user.emailVerifiedAt) },
    org: org ? { name: org.name, domain: org.domain, tenantId: org.interceptorTenantId } : null,
    secondFactorOk: session.secondFactorOk,
  });
}
