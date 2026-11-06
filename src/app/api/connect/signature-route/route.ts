import { NextResponse } from "next/server";
import { isEmail } from "@/lib/briefing";
import { getWebClientBaseUrl, recordConnectEvent, RTFCT_CONNECT_ENTITY } from "@/lib/rtfct-connect";
import { getRtfctConnectTier, parseAdmin, tierIdToUrlParam } from "@/lib/rtfct-connect-tiers";

export const runtime = "edge";

type SignatureRouteBody = {
  tierId?: unknown;
  admin?: unknown;
  signatoryEmail?: unknown;
  message?: unknown;
};

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

async function sendSignatureRouteEmail(input: {
  to: string;
  requesterName: string;
  requesterEmail: string;
  company: string;
  tierName: string;
  message: string | null;
  executionUrl: string;
}): Promise<"sent" | "dev_not_configured"> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  if (!apiKey) return "dev_not_configured";

  const messageHtml = input.message
    ? `<blockquote style="border-left:3px solid #e6ce7e;margin:16px 0;padding:12px 16px;color:#0f1f2a;background:#f5f5f0;">${escapeHtml(input.message)}</blockquote>`
    : "";

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      authorization: `Bearer ${apiKey}`,
      "content-type": "application/json",
    },
    body: JSON.stringify({
      from: "RTFCT Legal <briefings@rtfct.net>",
      to: [input.to],
      subject: `RTFCT Connect MSA review requested by ${input.company}`,
      html: `
        <p>${escapeHtml(input.requesterName)} requested your legal review and execution of the RTFCT Connect MSA.</p>
        ${messageHtml}
        <p><strong>Company:</strong> ${escapeHtml(input.company)}</p>
        <p><strong>Tier:</strong> ${escapeHtml(input.tierName)}</p>
        <p><a href="${input.executionUrl}">Open secure MSA execution link</a></p>
        <p style="color:#64748b;font-size:12px;">Requested by ${escapeHtml(input.requesterEmail)}. CIVITAS GROUP LLC is the contracting service entity.</p>
      `,
      text: [
        `${input.requesterName} requested your legal review and execution of the RTFCT Connect MSA.`,
        input.message ? `Message from requester:\n"${input.message}"` : "",
        `Company: ${input.company}`,
        `Tier: ${input.tierName}`,
        `Secure MSA execution link: ${input.executionUrl}`,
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
  let body: SignatureRouteBody;
  try {
    body = (await request.json()) as SignatureRouteBody;
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }

  const tier = getRtfctConnectTier(body.tierId);
  const admin = parseAdmin(body.admin);
  if (!tier || !admin || !isEmail(body.signatoryEmail)) {
    return NextResponse.json({ error: "validation_failed" }, { status: 400 });
  }

  const signatoryEmail = body.signatoryEmail.trim().toLowerCase();
  const message = typeof body.message === "string" && body.message.trim() ? body.message.trim() : null;
  const tierSlug = tierIdToUrlParam(tier.id);
  const executionUrl = `${getWebClientBaseUrl(request)}/checkout/msa?tier=${encodeURIComponent(tierSlug)}&delegated=1`;

  try {
    const delivery = await sendSignatureRouteEmail({
      to: signatoryEmail,
      requesterName: admin.name,
      requesterEmail: admin.email,
      company: admin.company,
      tierName: tier.name,
      message,
      executionUrl,
    });

    await recordConnectEvent({
      checkoutId: `signature-route:${crypto.randomUUID()}`,
      kind: "msa_signature_route_requested",
      detail: {
        entity: RTFCT_CONNECT_ENTITY,
        tier_id: tier.id,
        requester_email: admin.email,
        signatory_email: signatoryEmail,
        message,
        delivery,
      },
    });

    return NextResponse.json({ ok: true, delivery });
  } catch (error) {
    console.error("MSA signature route email failed", error);
    return NextResponse.json({ error: "signature_route_failed" }, { status: 502 });
  }
}
