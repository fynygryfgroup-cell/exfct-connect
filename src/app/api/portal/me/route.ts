import { NextResponse } from "next/server";
import { NO_STORE, portalMember } from "@/lib/portal-auth";

export const runtime = "edge";

/** Caller's org, role and brand manifest for the portal shell. */
export async function GET(): Promise<Response> {
  const auth = await portalMember();
  if ("response" in auth) return auth.response;
  const { clientOrg, role, email } = auth.member;
  let brand: unknown = {};
  try {
    brand = JSON.parse(clientOrg.brandManifestJson || "{}");
  } catch {
    brand = {};
  }
  return NextResponse.json(
    { ok: true, email, role, org: { id: clientOrg.id, name: clientOrg.name, domain: clientOrg.domain }, brand },
    { headers: NO_STORE },
  );
}
