import { NextResponse } from "next/server";
import { constantTimeEqual } from "@/lib/accounts/crypto";
import { runRegistryBilling } from "@/lib/registry-billing";

export const runtime = "edge";

/** Called by the n8n schedule; all billing decisions are made here, not in n8n. */
export async function POST(request: Request): Promise<Response> {
  const want = process.env.REGISTRY_BILLING_TOKEN?.trim();
  if (!want) return NextResponse.json({ error: "not_configured" }, { status: 503 });
  const got = (request.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  const enc = new TextEncoder();
  if (got.length !== want.length || !constantTimeEqual(enc.encode(got), enc.encode(want))) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const report = await runRegistryBilling();
  if (report.errors.length) console.error("registry_billing_errors", report.errors.join(" | "));
  return NextResponse.json(report, { headers: { "cache-control": "no-store" } });
}
