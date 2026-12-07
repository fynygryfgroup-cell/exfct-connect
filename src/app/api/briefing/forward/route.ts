import { NextResponse } from "next/server";
import { brandForHost, sendBrandedEmail } from "@/lib/email/send";
import {
  briefingPdfUrl,
  normalizeBriefingRecipients,
  recordBriefingLead,
} from "@/lib/briefing";
import { verifiedSender } from "@/lib/accounts/session";

export const runtime = "edge";

type ForwardBody = {
  colleagueEmail?: unknown;
  colleagueEmails?: unknown;
  message?: unknown;
  sourcePath?: unknown;
};

async function sendBriefingEmail(input: {
  to: string;
  requesterName: string;
  requesterEmail: string;
  message: string | null;
  briefingUrl: string;
}): Promise<"sent" | "dev_not_configured"> {
  const r = await sendBrandedEmail({
    event: "briefing_forward",
    to: input.to,
    template: "briefing-forward",
    brand: brandForHost(new URL(input.briefingUrl).host),
    replyTo: input.requesterEmail,
    fields: { "requester-name": input.requesterName, "requester-email": input.requesterEmail, "briefing-url": input.briefingUrl, message: input.message ?? "" },
  });
  if (r === "not_configured") return "dev_not_configured";
  if (r !== "sent") throw new Error(`mail_${r}`);
  return "sent";
}


export async function POST(request: Request): Promise<Response> {
  const sender = await verifiedSender(request);
  if (!sender) return NextResponse.json({ error: "sign_in_required" }, { status: 401 });

  let body: ForwardBody;
  try {
    body = (await request.json()) as ForwardBody;
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }

  const recipients = normalizeBriefingRecipients(body);
  if (!recipients?.length) {
    return NextResponse.json({ error: "valid_colleague_emails_required" }, { status: 400 });
  }

  const requesterEmail = sender.email;
  const requesterName = sender.name || (requesterEmail.split("@")[0] ?? requesterEmail);
  const message = typeof body.message === "string" && body.message.trim() ? body.message.trim() : null;
  const briefingUrl = briefingPdfUrl(request, requesterEmail);

  for (const colleagueEmail of recipients) {
    await recordBriefingLead({
      requesterEmail,
      colleagueEmail,
      message,
      sourcePath: typeof body.sourcePath === "string" ? body.sourcePath : null,
      kind: "stakeholder_forward",
    });
  }

  try {
    let delivery: "sent" | "dev_not_configured" = "sent";
    for (const to of recipients) {
      const result = await sendBriefingEmail({
        to,
        requesterName,
        requesterEmail,
        message,
        briefingUrl,
      });
      if (result === "dev_not_configured") delivery = "dev_not_configured";
    }

    return NextResponse.json({ ok: true, delivery, colleagueEmails: recipients });
  } catch (error) {
    console.error("Briefing email delivery failed", error);
    return NextResponse.json({ error: "briefing_email_failed" }, { status: 502 });
  }
}
