import { NextResponse } from "next/server";
import { isEmail } from "@/lib/briefing";
import {
  getRtfctConnectTier,
  getRequestIp,
  insertWireProvisioningIntake,
  recordConnectEvent,
  RTFCT_CONNECT_ENTITY,
} from "@/lib/rtfct-connect";

export const runtime = "edge";

type Body = {
  corporateEmail?: unknown;
  entityName?: unknown;
  tierId?: unknown;
  msaCheckoutId?: unknown;
};

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

async function sendWireIntakeConfirmation(input: {
  to: string;
  requestId: string;
  entityName: string;
  tierName: string;
}): Promise<"sent" | "dev_not_configured"> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  if (!apiKey) return "dev_not_configured";

  const subject = `CIVITAS GROUP LLC — Provisioning request ${input.requestId.slice(0, 8)}… (awaiting treasury)`;
  const text = [
    "Provisioning request received. Treasury will follow with formal invoice and wire instructions.",
    "",
    `Request ID: ${input.requestId}`,
    `Entity: ${input.entityName}`,
    `Tier: ${input.tierName}`,
    "",
    "This message confirms intake only. Do not remit funds until you receive CIVITAS GROUP LLC wire instructions on company letterhead.",
  ].join("\n");

  const html = `
    <p style="font-family:IBM Plex Mono,monospace;font-size:12px;color:#0f1f2a;">
      Provisioning request received. Treasury clearance pending.
    </p>
    <p style="font-family:IBM Plex Mono,monospace;font-size:11px;">
      Request ID: <code>${escapeHtml(input.requestId)}</code><br/>
      Entity: ${escapeHtml(input.entityName)}<br/>
      Tier: ${escapeHtml(input.tierName)}
    </p>
    <p style="font-family:IBM Plex Mono,monospace;font-size:11px;color:#355663;">
      Wire instructions and invoice are issued separately by CIVITAS GROUP LLC treasury. Do not transfer funds until you receive those documents.
    </p>
    <p style="font-size:10px;color:#64748b;">${RTFCT_CONNECT_ENTITY}</p>
  `;

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      authorization: `Bearer ${apiKey}`,
      "content-type": "application/json",
    },
    body: JSON.stringify({
      from: "RTFCT Connect Treasury <briefings@rtfct.net>",
      to: [input.to],
      subject,
      html,
      text,
    }),
  });

  if (!response.ok) throw new Error(`resend_failed:${response.status}`);
  return "sent";
}

export async function POST(request: Request): Promise<Response> {
  let body: Body;
  try {
    body = (await request.json()) as Body;
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }

  const corporateEmail = typeof body.corporateEmail === "string" ? body.corporateEmail.trim().toLowerCase() : "";
  const entityName = typeof body.entityName === "string" ? body.entityName.trim() : "";
  const tierPayload = typeof body.tierId === "string" ? body.tierId.trim() : "";
  const msaCheckoutIdRaw = typeof body.msaCheckoutId === "string" ? body.msaCheckoutId.trim() : "";
  const msaCheckoutId = msaCheckoutIdRaw.length > 0 ? msaCheckoutIdRaw : null;

  if (!corporateEmail || !isEmail(corporateEmail) || !entityName || entityName.length < 2) {
    return NextResponse.json({ error: "validation_failed" }, { status: 400 });
  }

  const tier = getRtfctConnectTier(tierPayload);
  if (!tier) {
    return NextResponse.json({ error: "invalid_tier" }, { status: 400 });
  }

  const requestIp = getRequestIp();
  const userAgent = request.headers.get("user-agent");

  let record: { id: string };
  try {
    record = await insertWireProvisioningIntake({
      corporateEmail,
      entityName,
      tierId: tier.id,
      msaCheckoutId,
      requestIp,
      userAgent,
    });
  } catch (error) {
    console.error("wire_provisioning_intake_insert_failed", error);
    return NextResponse.json({ error: "persistence_failed" }, { status: 500 });
  }

  await recordConnectEvent({
    checkoutId: record.id,
    kind: "wire_provisioning_requested",
    detail: {
      entity: RTFCT_CONNECT_ENTITY,
      tier_id: tier.id,
      corporate_email: corporateEmail,
      entity_name: entityName,
      msa_checkout_id: msaCheckoutId,
      status: "PENDING_WIRE_TRANSFER",
    },
  });

  let emailDelivery: "sent" | "dev_not_configured" = "dev_not_configured";
  try {
    emailDelivery = await sendWireIntakeConfirmation({
      to: corporateEmail,
      requestId: record.id,
      entityName,
      tierName: tier.name,
    });
  } catch (error) {
    console.error("wire_intake_confirmation_email_failed", error);
  }

  const n8nUrl = process.env.CIVITAS_N8N_WIRE_INTAKE_WEBHOOK_URL?.trim();
  if (n8nUrl) {
    try {
      await fetch(n8nUrl, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          wire_request_id: record.id,
          corporate_email: corporateEmail,
          entity_name: entityName,
          tier_id: tier.id,
          msa_checkout_id: msaCheckoutId,
          status: "PENDING_WIRE_TRANSFER",
        }),
      });
    } catch (error) {
      console.warn("wire_intake_n8n_webhook_failed", error);
    }
  }

  return NextResponse.json({
    ok: true,
    wire_request_id: record.id,
    email_dispatch: emailDelivery,
    status: "PENDING_WIRE_TRANSFER",
  });
}
