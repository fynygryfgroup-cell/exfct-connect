import { NextResponse } from "next/server";
import { parseMsaExecutionPersistBody, persistMsaExecutionRow } from "@/lib/msa-execution-store";

export const runtime = "edge";

function isAuthorized(request: Request): boolean {
  const expected = process.env.BEARER_TOKEN?.trim();
  if (!expected) return false;
  const header = request.headers.get("authorization")?.trim();
  if (!header?.toLowerCase().startsWith("bearer ")) return false;
  return header.slice(7).trim() === expected;
}

export async function POST(request: Request): Promise<Response> {
  if (!isAuthorized(request)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }

  const input = parseMsaExecutionPersistBody(body);
  if (!input) {
    return NextResponse.json({ error: "validation_failed" }, { status: 400 });
  }

  try {
    const record = await persistMsaExecutionRow(input);
    return NextResponse.json({
      ok: true,
      id: record.id,
      checkout_id: record.id,
      tier_id: record.tierId,
      legal_executed_at: record.legalExecutedAt,
      signer_name: record.signerName,
      entity: "CIVITAS_LLC",
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error("msa_execution_persist_failed", { message });
    return NextResponse.json({ error: "msa_execution_persistence_failed", message }, { status: 500 });
  }
}
