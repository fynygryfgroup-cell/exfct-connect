import { NextResponse } from "next/server";
import { bearerOk } from "@/lib/auth";
import { isEmailBrand } from "@/lib/email/brands";
import { EmailFieldError, renderEmail, templateById } from "@/lib/email/templates";

export const runtime = "edge";

const NO_STORE = { "cache-control": "no-store" };

/** n8n renders the templates Connect does not send itself: {template, brand, fields} -> {subject, html, text, tracking, headers}. */
export async function POST(request: Request): Promise<Response> {
  if (!bearerOk(request)) return NextResponse.json({ error: "unauthorized" }, { status: 401, headers: NO_STORE });
  let body: { template?: unknown; brand?: unknown; fields?: unknown };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400, headers: NO_STORE });
  }
  if (typeof body.template !== "string" || !templateById(body.template)) {
    return NextResponse.json({ error: "unknown_template" }, { status: 400, headers: NO_STORE });
  }
  if (!isEmailBrand(body.brand)) return NextResponse.json({ error: "unknown_brand" }, { status: 400, headers: NO_STORE });
  const raw = body.fields && typeof body.fields === "object" ? (body.fields as Record<string, unknown>) : {};
  const fields = Object.fromEntries(
    Object.entries(raw).filter(([, v]) => ["string", "number"].includes(typeof v)).map(([k, v]) => [k, String(v).slice(0, 2000)]),
  );
  try {
    return NextResponse.json(renderEmail(body.template, body.brand, fields), { headers: NO_STORE });
  } catch (err) {
    if (err instanceof EmailFieldError) return NextResponse.json({ error: "missing_fields", missing: err.missing }, { status: 422, headers: NO_STORE });
    throw err;
  }
}
