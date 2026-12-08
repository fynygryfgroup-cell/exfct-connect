import { NextResponse } from "next/server";
import { sameOriginJson } from "@/lib/accounts/http";
import { brandForHost, sendBrandedEmail } from "@/lib/email/send";
import { recordFunnelEvent } from "@/lib/funnel";
import { requestSandbox } from "@/lib/sandbox";

export const runtime = "edge";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const str = (v: unknown, max = 120): string => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");

/** Sandbox sign-up: corporate email only, one per domain; the emailed link activates it. */
export async function POST(request: Request): Promise<Response> {
  if (!sameOriginJson(request)) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const name = str(body?.name);
  const company = str(body?.company);
  const email = str(body?.email, 254).toLowerCase();
  if (!name || !company || !EMAIL.test(email) || body?.accept !== true) return NextResponse.json({ error: "validation_failed" }, { status: 400 });

  const req = await requestSandbox({ name, email, company });
  if (!req.ok) return NextResponse.json({ error: req.error }, { status: req.error === "domain_used" ? 409 : 400 });

  const url = new URL(request.url);
  const mailed = await sendBrandedEmail({
    event: "sandbox_verify",
    to: email,
    template: "sandbox-verify",
    brand: brandForHost(url.host),
    fields: { "contact-name": name, company, "activate-link": `${url.origin}/sandbox/activate#t=${req.token}` },
  });
  await recordFunnelEvent({ dealId: null, kind: "sandbox_requested", company, contactEmail: email, detail: { domain: req.domain, mailed } });
  if (mailed !== "sent") return NextResponse.json({ error: "mail_failed_retry" }, { status: 502 });
  return NextResponse.json({ ok: true });
}
