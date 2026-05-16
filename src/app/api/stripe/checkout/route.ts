import { NextResponse } from "next/server";
import {
  findMsaExecution,
  getRtfctConnectTier,
  patchConnectOrgMatrix,
  getStripeClient,
  getWebClientBaseUrl,
  recordConnectEvent,
  RTFCT_CONNECT_ENTITY,
  type MsaExecutionRecord,
} from "@/lib/rtfct-connect";
import { type RtfctConnectTier, tierIdToUrlParam } from "@/lib/rtfct-connect-tiers";

export const runtime = "edge";

type CheckoutBody = {
  tierId?: unknown;
  checkoutId?: unknown;
  procurement?: unknown;
};

type ProcurementRouting = {
  accountsPayableEmail: string;
  purchaseOrderNumber: string | null;
  procurementMessage: string | null;
};

function invoicePrimaryDescription(tier: RtfctConnectTier, msa: MsaExecutionRecord, procurement: ProcurementRouting | null): string {
  if (procurement) return `RTFCT Connect ${tier.name} procurement invoice`;
  if (tier.id === "sovereign_vault" && msa.wholesaleSubVaultCount > 0) {
    return `RTFCT Connect Sovereign Vault annual commitment (base + ${msa.wholesaleSubVaultCount} Wholesale Sub-Vault add-on(s))`;
  }
  return `RTFCT Connect ${tier.name} annual invoice`;
}

function invoiceItemDescription(tier: RtfctConnectTier, msa: MsaExecutionRecord): string {
  if (tier.id === "sovereign_vault" && msa.wholesaleSubVaultCount > 0) {
    return `Sovereign Vault + ${msa.wholesaleSubVaultCount} Wholesale Sub-Vault(s) — total annual per Service Schedule`;
  }
  return `${tier.name} (${tier.priceLabel})`;
}

function metadataFor(input: {
  checkoutId: string;
  tierId: string;
  company: string;
  procurement: ProcurementRouting | null;
  wholesaleSubVaultCount: number;
  annualCommitmentCents: number;
}): Record<string, string> {
  return {
    entity: RTFCT_CONNECT_ENTITY,
    checkout_id: input.checkoutId,
    tier_id: input.tierId,
    company: input.company,
    wholesale_sub_vault_count: String(input.wholesaleSubVaultCount),
    annual_commitment_cents: String(input.annualCommitmentCents),
    ...(input.procurement
      ? {
          accounts_payable_email: input.procurement.accountsPayableEmail,
          purchase_order_number: input.procurement.purchaseOrderNumber ?? "",
          procurement_message: input.procurement.procurementMessage ?? "",
        }
      : {}),
  };
}

function parseProcurement(raw: unknown): ProcurementRouting | null {
  if (!raw || typeof raw !== "object") return null;
  const value = raw as Record<string, unknown>;
  const accountsPayableEmail =
    typeof value.accountsPayableEmail === "string" ? value.accountsPayableEmail.trim().toLowerCase() : "";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(accountsPayableEmail)) return null;

  return {
    accountsPayableEmail,
    purchaseOrderNumber: typeof value.purchaseOrderNumber === "string" ? value.purchaseOrderNumber.trim() || null : null,
    procurementMessage: typeof value.procurementMessage === "string" ? value.procurementMessage.trim() || null : null,
  };
}

export async function POST(request: Request): Promise<Response> {
  const stripe = getStripeClient();
  if (!stripe) return NextResponse.json({ error: "stripe_not_configured" }, { status: 501 });

  let body: CheckoutBody;
  try {
    body = (await request.json()) as CheckoutBody;
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }

  const tier = getRtfctConnectTier(body.tierId);
  const checkoutId = typeof body.checkoutId === "string" ? body.checkoutId.trim() : "";
  if (!tier || !checkoutId) return NextResponse.json({ error: "validation_failed" }, { status: 400 });

  const msa = await findMsaExecution(checkoutId);
  if (!msa) return NextResponse.json({ error: "msa_required" }, { status: 409 });
  if (msa.tierId !== tier.id) return NextResponse.json({ error: "tier_mismatch" }, { status: 409 });

  const baseUrl = getWebClientBaseUrl(request);
  const procurement = parseProcurement(body.procurement);
  if (procurement) {
    await patchConnectOrgMatrix(checkoutId, { apEmail: procurement.accountsPayableEmail });
  }
  const tierSlug = tierIdToUrlParam(tier.id);
  const metadata = metadataFor({
    checkoutId,
    tierId: tier.id,
    company: msa.admin.company,
    procurement,
    wholesaleSubVaultCount: msa.wholesaleSubVaultCount,
    annualCommitmentCents: msa.annualCommitmentCents,
  });

  if (tier.stripeMode === "invoice" || procurement) {
    const customer = await stripe.customers.create({
      email: procurement?.accountsPayableEmail ?? msa.admin.email,
      name: procurement ? `${msa.admin.company} Accounts Payable` : msa.admin.name,
      metadata,
    });
    const invoice = await stripe.invoices.create({
      customer: customer.id,
      collection_method: "send_invoice",
      days_until_due: 30,
      auto_advance: false,
      description: invoicePrimaryDescription(tier, msa, procurement),
      metadata,
    });
    await stripe.invoiceItems.create({
      customer: customer.id,
      invoice: invoice.id,
      amount: msa.annualCommitmentCents,
      currency: "usd",
      description: invoiceItemDescription(tier, msa),
      metadata,
    });
    await stripe.invoices.finalizeInvoice(invoice.id);
    const sent = await stripe.invoices.sendInvoice(invoice.id);
    await recordConnectEvent({
      checkoutId,
      kind: "stripe_invoice_created",
      detail: {
        customer_id: customer.id,
        invoice_id: invoice.id,
        hosted_invoice_url: sent.hosted_invoice_url,
        procurement,
      },
    });
    return NextResponse.json({
      ok: true,
      mode: "invoice",
      invoice_url: sent.hosted_invoice_url,
    });
  }

  const session = await stripe.checkout.sessions.create({
    mode: "subscription",
    customer_email: msa.admin.email,
    client_reference_id: checkoutId,
    payment_method_types: ["card", "us_bank_account"],
    line_items: [
      {
        quantity: 1,
        price_data: {
          currency: "usd",
          recurring: { interval: tier.interval },
          unit_amount: msa.annualCommitmentCents,
          product_data: {
            name: `RTFCT Connect ${tier.name}`,
            description: tier.summary,
            metadata,
          },
        },
      },
    ],
    metadata,
    subscription_data: { metadata },
    success_url: `${baseUrl}/checkout/init?checkout_id=${encodeURIComponent(checkoutId)}&tier=${encodeURIComponent(tierSlug)}&session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${baseUrl}/checkout/payment?checkout_id=${encodeURIComponent(checkoutId)}&tier=${encodeURIComponent(tierSlug)}&canceled=1`,
  });
  await recordConnectEvent({
    checkoutId,
    kind: "stripe_checkout_session_created",
    detail: { session_id: session.id, url: session.url },
  });
  return NextResponse.json({ ok: true, mode: "checkout", url: session.url });
}
