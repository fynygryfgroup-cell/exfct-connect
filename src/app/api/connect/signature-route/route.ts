import { NextResponse } from "next/server";
import { brandForHost, sendBrandedEmail } from "@/lib/email/send";
import { isEmail } from "@/lib/briefing";
import { getWebClientBaseUrl, recordConnectEvent, RTFCT_CONNECT_ENTITY } from "@/lib/rtfct-connect";
import { getRtfctConnectTier, tierIdToUrlParam } from "@/lib/rtfct-connect-tiers";
import { verifiedSender } from "@/lib/accounts/session";

export const runtime = "edge";

type SignatureRouteBody = {
  tierId?: unknown;
  signatoryEmail?: unknown;
  message?: unknown;
};

async function sendSignatureRouteEmail(input: {
  to: string;
  requesterName: string;
  requesterEmail: string;
  company: string;
  tierName: string;
  message: string | null;
  executionUrl: string;
}): Promise<"sent" | "dev_not_configured"> {
  const r = await sendBrandedEmail({
    event: "signature_request",
    to: input.to,
    template: "signature-request",
    brand: brandForHost(new URL(input.executionUrl).host),
    replyTo: input.requesterEmail,
    fields: {
      company: input.company,
      agreement: "Master Services Agreement",
      "sign-url": input.executionUrl,
      "requester-name": input.requesterName,
      "requester-email": input.requesterEmail,
      "tier-name": input.tierName,
      message: input.message ?? "",
    },
  });
  if (r === "not_configured") return "dev_not_configured";
  if (r !== "sent") throw new Error(`mail_${r}`);
  return "sent";
}


export async function POST(request: Request): Promise<Response> {
  const admin = await verifiedSender(request);
  if (!admin) return NextResponse.json({ error: "sign_in_required" }, { status: 401 });

  let body: SignatureRouteBody;
  try {
    body = (await request.json()) as SignatureRouteBody;
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }

  const tier = getRtfctConnectTier(body.tierId);
  if (!tier || !isEmail(body.signatoryEmail)) {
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
