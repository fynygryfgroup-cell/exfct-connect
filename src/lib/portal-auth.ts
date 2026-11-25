import { NextResponse } from "next/server";
import { currentSession } from "@/lib/accounts/session";
import { membershipForEmail, type PortalMember } from "@/lib/portal-store";

export const NO_STORE = { "cache-control": "no-store" };

/** Signed-in account user with a client-org membership, or the error response to return. */
export async function portalMember(): Promise<{ member: PortalMember } | { response: Response }> {
  const session = await currentSession();
  if (!session) return { response: NextResponse.json({ error: "unauthenticated" }, { status: 401, headers: NO_STORE }) };
  const member = await membershipForEmail(session.user.email);
  if (!member) return { response: NextResponse.json({ error: "no_membership" }, { status: 403, headers: NO_STORE }) };
  return { member };
}
