import { NextResponse } from "next/server";
import { formatUsdAnnualFromCents, formatUsdPerMonthFromCents, WHOLESALE_SUB_VAULT_PRICE_CENTS } from "@/lib/connect-intake";
import { isEmail } from "@/lib/briefing";
import { findMsaExecution, getRtfctConnectTier, recordConnectEvent, RTFCT_CONNECT_ENTITY, type MsaExecutionRecord } from "@/lib/rtfct-connect";
import type { RtfctConnectTier } from "@/lib/rtfct-connect";
import { invoiceEmail } from "@/lib/notify";
import type { EmailPayload } from "@/lib/email/templates";

export const runtime = "edge";

/** Strict payload for self-hosted n8n invoice / PDF orchestration. */
type InvoiceN8nWebhookPayload = {
  msa_id: string;
  tier_id: string;
  /** USD cents — canonical total from MSA execution. */
  total_amount: number;
  /** Catalog tier amount in USD cents (before Sovereign add-ons). */
  base_price: number;
  /** Sovereign Wholesale Sub-Vault add-ons only; otherwise 0. */
  add_on_price: number;
  ap_name: string;
  ap_email: string;
  po_number: string | null;
  signatory_name: string;
  company_name: string;
  /** Opaque RTFCT Connect tenant identifiers for downstream automation loops. */
  connect_tenant_id: string | null;
  /** Shown exactly once upstream — treasury/n8n only; operational secret. */
  connect_api_key: string | null;
  /** Branded invoice email for the AP contact (payment-confirmation, invoice-issued); n8n sends it. */
  email: EmailPayload | null;
};

function buildInvoiceN8nPayload(
  msa: MsaExecutionRecord,
  tier: RtfctConnectTier,
  apName: string,
  apEmail: string,
  poNumber: string | null,
): InvoiceN8nWebhookPayload {
  const basePrice = tier.amountCents;
  const addOnPrice =
    msa.tierId === "sovereign_vault" ? msa.wholesaleSubVaultCount * WHOLESALE_SUB_VAULT_PRICE_CENTS : 0;
  return {
    msa_id: msa.id,
    tier_id: tier.id,
    total_amount: msa.annualCommitmentCents,
    base_price: basePrice,
    add_on_price: addOnPrice,
    ap_name: apName,
    ap_email: apEmail,
    po_number: poNumber,
    signatory_name: msa.signerName,
    company_name: msa.admin.company,
    connect_tenant_id: msa.connectTenantId,
    connect_api_key: msa.connectTenantApiKey,
    email: invoiceEmail({
      dealId: msa.id,
      company: msa.admin.company,
      contactName: apName,
      planName: tier.name,
      planCode: tier.id,
      amount: formatInvoiceAmountLabel(msa),
    }),
  };
}

/** Best-effort: never throw; failures only log and return status for analytics. */
async function postN8nInvoiceWebhook(payload: InvoiceN8nWebhookPayload): Promise<"delivered" | "not_configured" | "failed"> {
  const url = process.env.CIVITAS_N8N_INVOICE_WEBHOOK_URL?.trim();
  if (!url) {
    console.warn(
      "Enterprise invoice n8n webhook skipped: CIVITAS_N8N_INVOICE_WEBHOOK_URL is not configured.",
    );
    return "not_configured";
  }

  try {
    const response = await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (!response.ok) {
      const body = await response.text().catch(() => "");
      console.error(
        "Enterprise invoice n8n webhook HTTP error:",
        `${response.status} ${response.statusText}`,
        body.slice(0, 1000),
      );
      return "failed";
    }
    return "delivered";
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error("Enterprise invoice n8n webhook fetch failed:", message, error);
    return "failed";
  }
}

type Body = {
  checkoutId?: unknown;
  tierId?: unknown;
  accountsPayableContactName?: unknown;
  accountsPayableEmail?: unknown;
  purchaseOrderNumber?: unknown;
  financeMessage?: unknown;
};

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatInvoiceAmountLabel(msa: MsaExecutionRecord): string {
  const tier = getRtfctConnectTier(msa.tierId);
  if (!tier) return formatUsdAnnualFromCents(msa.annualCommitmentCents);
  if (tier.interval === "month") {
    return `${formatUsdPerMonthFromCents(tier.amountCents)} (monthly per MSA)`;
  }
  return `${formatUsdAnnualFromCents(msa.annualCommitmentCents)} (annual per MSA)`;
}

async function sendTreasuryEmail(input: {
  to: string;
  subject: string;
  text: string;
  html: string;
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
      from: "EXFCT Connect Treasury <briefings@exfct.com>",
      to: [input.to],
      subject: input.subject,
      html: input.html,
      text: input.text,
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

  const checkoutId = typeof body.checkoutId === "string" ? body.checkoutId.trim() : "";
  const tierPayload = typeof body.tierId === "string" ? body.tierId.trim() : "";
  const accountsPayableContactName =
    typeof body.accountsPayableContactName === "string" ? body.accountsPayableContactName.trim() : "";
  const accountsPayableEmailRaw = typeof body.accountsPayableEmail === "string" ? body.accountsPayableEmail.trim() : "";
  const purchaseOrderNumber =
    typeof body.purchaseOrderNumber === "string" && body.purchaseOrderNumber.trim()
      ? body.purchaseOrderNumber.trim()
      : null;
  const financeMessage =
    typeof body.financeMessage === "string" && body.financeMessage.trim() ? body.financeMessage.trim() : null;

  if (!checkoutId || !accountsPayableContactName || !isEmail(accountsPayableEmailRaw)) {
    return NextResponse.json({ error: "validation_failed" }, { status: 400 });
  }

  const msa = await findMsaExecution(checkoutId);
  if (!msa) {
    return NextResponse.json({ error: "msa_not_found" }, { status: 404 });
  }

  const tier = getRtfctConnectTier(tierPayload || msa.tierId);
  if (!tier || tier.id !== msa.tierId) {
    return NextResponse.json({ error: "tier_mismatch" }, { status: 409 });
  }

  const apEmailNorm = accountsPayableEmailRaw.toLowerCase();
  const n8nPayload = buildInvoiceN8nPayload(msa, tier, accountsPayableContactName, apEmailNorm, purchaseOrderNumber);
  const n8nDelivery = await postN8nInvoiceWebhook(n8nPayload);
  const amountSummary = formatInvoiceAmountLabel(msa);
  /** Single-line treasury instruction (requested copy). */
  const coreLine =
    `New Contract Signed: ${tier.name}. MSA Executed by ${msa.signerName}. Please send manual invoice for ${amountSummary} to ${apEmailNorm}.`;

  const subject = coreLine.substring(0, 500);

  const detailLines = [
    coreLine,
    "",
    `Checkout / MSA ID: ${checkoutId}`,
    `Company (buyer): ${msa.admin.company}`,
    `Buyer admin email: ${msa.admin.email}`,
    `Accounts Payable contact: ${accountsPayableContactName}`,
    `Accounts Payable email (invoice destination): ${apEmailNorm}`,
    purchaseOrderNumber ? `PO: ${purchaseOrderNumber}` : "",
    financeMessage ? `Internal context:\n${financeMessage}` : "",
  ]
    .filter(Boolean)
    .join("\n");

  const treasuryTo =
    process.env.CIVITAS_TREASURY_INVOICE_EMAIL?.trim().toLowerCase() || "billing@civitasllc.com";

  const html = `
    <p>${escapeHtml(coreLine)}</p>
    <hr style="border:0;border-top:1px solid #334155;margin:24px 0;" />
    <p><strong>Checkout / MSA ID:</strong> ${escapeHtml(msa.id)}</p>
    <p><strong>Company:</strong> ${escapeHtml(msa.admin.company)}</p>
    <p><strong>Buyer admin:</strong> ${escapeHtml(msa.admin.name)} &lt;${escapeHtml(msa.admin.email)}&gt;</p>
    <p><strong>A/P contact:</strong> ${escapeHtml(accountsPayableContactName)}</p>
    <p><strong>A/P email:</strong> ${escapeHtml(apEmailNorm)}</p>
    ${purchaseOrderNumber ? `<p><strong>PO:</strong> ${escapeHtml(purchaseOrderNumber)}</p>` : ""}
    ${financeMessage ? `<p><strong>Internal context:</strong></p><blockquote>${escapeHtml(financeMessage)}</blockquote>` : ""}
    <p style="color:#64748b;font-size:12px;">Entity: ${RTFCT_CONNECT_ENTITY}. Pre-Stripe enterprise invoicing path.</p>
  `;

  let delivery: "sent" | "dev_not_configured" | "treasury_notification_offline" = "dev_not_configured";
  let treasuryEmailFailureMessage: string | null = null;
  try {
    delivery = await sendTreasuryEmail({
      to: treasuryTo,
      subject,
      text: detailLines,
      html,
    });
  } catch (error) {
    treasuryEmailFailureMessage = error instanceof Error ? error.message : String(error);
    console.error(
      "Enterprise invoice treasury notification failed:",
      treasuryEmailFailureMessage,
      error,
    );
    delivery = "treasury_notification_offline";
  }

  const invoiceQueuedOffline =
    delivery === "treasury_notification_offline" ||
    delivery === "dev_not_configured" ||
    n8nDelivery !== "delivered";

  const offlineFragments: string[] = [];
  if (delivery === "dev_not_configured") {
    offlineFragments.push(
      "Treasury inbox email was not dispatched (RESEND_API_KEY missing or outbound email inactive in this environment).",
    );
  }
  if (n8nDelivery === "not_configured") {
    offlineFragments.push(
      "CIVITAS_N8N_INVOICE_WEBHOOK_URL is unset; invoice automation webhook was skipped.",
    );
  } else if (n8nDelivery === "failed") {
    offlineFragments.push(
      "Invoice automation webhook (n8n) was unreachable or returned an error.",
    );
  }
  if (delivery === "treasury_notification_offline" && treasuryEmailFailureMessage) {
    offlineFragments.push(treasuryEmailFailureMessage);
  }

  await recordConnectEvent({
    checkoutId: msa.id,
    kind: "enterprise_invoice_requested",
    detail: {
      entity: RTFCT_CONNECT_ENTITY,
      tier_id: tier.id,
      tier_name: tier.name,
      signer_name: msa.signerName,
      amount_summary: amountSummary,
      accounts_payable_email: apEmailNorm,
      accounts_payable_contact_name: accountsPayableContactName,
      purchase_order_number: purchaseOrderNumber,
      finance_message: financeMessage,
      delivery,
      n8n_invoice_webhook: n8nDelivery,
      invoice_queued_offline: invoiceQueuedOffline,
      ...(treasuryEmailFailureMessage ?
        { treasury_email_error_message: treasuryEmailFailureMessage }
      : {}),
    },
  });

  return NextResponse.json({
    ok: true,
    delivery,
    n8n_invoice_webhook: n8nDelivery,
    invoice_queued_offline: invoiceQueuedOffline,
    ...(offlineFragments.length ?
      {
        message: offlineFragments.join(" "),
      }
    : {}),
  });
}
