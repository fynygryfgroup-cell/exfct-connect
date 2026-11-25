import { NextResponse } from "next/server";
import { bearerOk } from "@/lib/auth";
import { initiateDeal, type InitiateBody } from "@/lib/onboarding-initiate";

export const runtime = "edge";

export async function POST(request: Request): Promise<Response> {
  if (!bearerOk(request)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  let body: InitiateBody;
  try {
    body = (await request.json()) as InitiateBody;
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }
  return initiateDeal(body, new URL(request.url).origin);
}
