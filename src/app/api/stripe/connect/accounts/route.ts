import { NextResponse } from "next/server";
import { bearerOk } from "@/lib/auth";
import { ensureConnectedAccount, onboardingLink } from "@/lib/stripe-connect";
import { getStripeEntity } from "@/lib/stripe-entities";

export const runtime = "edge";

function origin(request: Request): string {
  return process.env.CONNECT_BASE_URL?.trim().replace(/\/+$/, "") || new URL(request.url).origin;
}

/**
 * Operator-only (Bearer): create (or reuse) a subsidiary's connected account and
 * return a fresh Stripe-hosted onboarding link. Body: { entity, contactEmail }.
 */
export async function POST(request: Request): Promise<Response> {
  if (!bearerOk(request)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  let body: { entity?: unknown; contactEmail?: unknown };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }
  const entity = getStripeEntity(String(body.entity ?? ""));
  const email = String(body.contactEmail ?? "").trim();
  if (!entity) return NextResponse.json({ error: "unknown_entity" }, { status: 400 });
  if (!/^[^\s@]+@[^\s@]+$/.test(email)) return NextResponse.json({ error: "invalid_email" }, { status: 400 });
  const acct = await ensureConnectedAccount(entity, email);
  if (!acct.ok) return NextResponse.json({ error: acct.error }, { status: 502 });
  const link = await onboardingLink(acct.accountId, origin(request));
  if (!link.ok) return NextResponse.json({ error: link.error, accountId: acct.accountId }, { status: 502 });
  return NextResponse.json({ accountId: acct.accountId, onboardingUrl: link.url });
}

/** Expired onboarding link (Stripe refresh_url): mint a new one and redirect. */
export async function GET(request: Request): Promise<Response> {
  const accountId = new URL(request.url).searchParams.get("refresh") ?? "";
  if (!/^acct_[A-Za-z0-9]+$/.test(accountId)) return NextResponse.json({ error: "invalid_account" }, { status: 400 });
  const link = await onboardingLink(accountId, origin(request));
  return link.ok ? NextResponse.redirect(link.url, 303) : NextResponse.json({ error: link.error }, { status: 502 });
}
