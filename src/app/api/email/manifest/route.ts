import { NextResponse } from "next/server";
import { buildManifest } from "@/lib/email/templates";

export const runtime = "edge";

/** Template ids, brands, merge fields and sequence steps for the n8n mail workflows. No secrets. */
export function GET(): Response {
  return NextResponse.json(buildManifest(), { headers: { "cache-control": "public, max-age=300" } });
}
