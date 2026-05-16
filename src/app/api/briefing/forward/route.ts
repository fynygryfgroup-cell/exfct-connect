import { NextResponse } from "next/server";
import {
  BRIEFING_FROM,
  briefingPdfUrl,
  isEmail,
  normalizeBriefingRecipients,
  recordBriefingLead,
} from "@/lib/briefing";

export const runtime = "edge";

type ForwardBody = {
  requesterEmail?: unknown;
  requesterName?: unknown;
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
  const apiKey = process.env.RESEND_API_KEY?.trim();
  if (!apiKey) return "dev_not_configured";

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      authorization: `Bearer ${apiKey}`,
      "content-type": "application/json",
    },
    body: JSON.stringify({
      from: BRIEFING_FROM,
      to: [input.to],
      subject: "RTFCT Substrate Briefing Dossier",
      html: `
        <p>Your colleague, ${input.requesterName}, requested you review this AI compliance infrastructure briefing.</p>
        ${input.message ? `<p><strong>Message:</strong> ${input.message}</p>` : ""}
        <p><a href="${input.briefingUrl}">Open the secure Substrate Briefing Dossier</a></p>
        <p style="color:#64748b;font-size:12px;">Requested by ${input.requesterEmail}. Sent by RTFCT from briefings@rtfct.net.</p>
      `,
      text: [
        `Your colleague, ${input.requesterName}, requested you review this AI compliance infrastructure briefing.`,
        input.message ? `Message: ${input.message}` : "",
        `Secure briefing link: ${input.briefingUrl}`,
        `Requested by ${input.requesterEmail}.`,
      ]
        .filter(Boolean)
        .join("\n\n"),
    }),
  });

  if (!response.ok) throw new Error(`resend_failed:${response.status}`);
  return "sent";
}

export async function POST(request: Request): Promise<Response> {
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

  const requesterEmail = isEmail(body.requesterEmail) ? body.requesterEmail.trim().toLowerCase() : "briefings@rtfct.net";
  const requesterName =
    typeof body.requesterName === "string" && body.requesterName.trim()
      ? body.requesterName.trim()
      : requesterEmail.split("@")[0] || "your colleague";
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
