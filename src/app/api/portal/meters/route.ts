import { NextResponse } from "next/server";
import { NO_STORE, portalMember } from "@/lib/portal-auth";

export const runtime = "edge";

/** Usage meters were read from Lago; they return once usage is reported to Stripe Billing Meters. */
export async function GET(): Promise<Response> {
  const auth = await portalMember();
  if ("response" in auth) return auth.response;
  return NextResponse.json({ error: "metering_not_configured" }, { status: 503, headers: NO_STORE });
}
