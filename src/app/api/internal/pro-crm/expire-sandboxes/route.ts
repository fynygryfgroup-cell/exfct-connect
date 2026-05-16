import { NextResponse } from "next/server";
import { wipeExpiredProCrmSandboxes } from "@/lib/pro-crm-targets";

export const runtime = "nodejs";

function authorizeBearer(request: Request): boolean {
  const secret = process.env.PRO_CRM_EXPIRE_CRON_SECRET?.trim();
  if (!secret) return false;
  const auth = request.headers.get("authorization")?.trim() ?? "";
  const prefix = "Bearer ";
  if (!auth.startsWith(prefix)) return false;
  return auth.slice(prefix.length).trim() === secret;
}

/** Alternative / adjunct to Workers cron — callable by n8n schedule with shared secret. */
export async function POST(request: Request): Promise<Response> {
  if (!authorizeBearer(request)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const cleared = await wipeExpiredProCrmSandboxes();
  return NextResponse.json({ ok: true, rows_updated: cleared });
}
