import { NextResponse } from "next/server";
import { bearerOk } from "@/lib/auth";
import { recordFunnelEvent } from "@/lib/funnel";
import { planDisplayName, resolveOnboardingPlan, resolveTribunalAddOn } from "@/lib/onboarding-plans";
import { buildSignableContractPdf } from "@/lib/onboarding-contract";
import { createSignatureRequest, libreSignConfig, notifySigners } from "@/lib/libresign";
import { verifyLagoPlan } from "@/lib/lago";
import { insertDeal, markSignaturePending, setDealError, setDealTribunal } from "@/lib/onboarding-store";
import { tenantDomainFromEmail } from "@/lib/tenant-domain";

export const runtime = "edge";

type InitiateBody = {
  planCode?: unknown;
  planName?: unknown;
  amountCents?: unknown;
  interval?: unknown;
  company?: unknown;
  contactName?: unknown;
  contactEmail?: unknown;
  lead?: unknown;
  /** At most one: the TRIBUNAL add-on, `{ code: "tribunal-<interval>", amountCents }`. */
  addons?: unknown;
};

function str(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(request: Request): Promise<Response> {
  if (!bearerOk(request)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  let body: InitiateBody;
  try {
    body = (await request.json()) as InitiateBody;
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }

  await recordFunnelEvent({
    kind: "initiate_received",
    planCode: typeof body.planCode === "string" ? body.planCode.trim() : null,
    company: typeof body.company === "string" ? body.company.trim() : null,
    contactEmail: typeof body.contactEmail === "string" ? body.contactEmail.trim().toLowerCase() : null,
  });

  const plan = resolveOnboardingPlan(body.planCode);
  const company = str(body.company);
  const contactName = str(body.contactName);
  const contactEmail = str(body.contactEmail).toLowerCase();
  const planName = str(body.planName) || plan?.planCode || "";
  const amountCents = typeof body.amountCents === "number" ? body.amountCents : NaN;
  const addons = Array.isArray(body.addons) ? (body.addons as { code?: unknown; amountCents?: unknown }[]) : [];
  const tribunal = plan && addons[0] ? resolveTribunalAddOn(addons[0].code, plan.interval) : null;
  const tribunalCents = typeof addons[0]?.amountCents === "number" ? addons[0].amountCents : NaN;
  const addonsValid =
    addons.length === 0 || (addons.length === 1 && tribunal !== null && Number.isInteger(tribunalCents) && tribunalCents > 0);

  if (
    !plan ||
    !company ||
    !contactName ||
    !EMAIL.test(contactEmail) ||
    !Number.isInteger(amountCents) ||
    amountCents <= 0 ||
    !addonsValid
  ) {
    await recordFunnelEvent({
      kind: "initiate_rejected",
      planCode: typeof body.planCode === "string" ? body.planCode.trim() : null,
      company: company || null,
      contactEmail: contactEmail || null,
      detail: { reason: "validation_failed" },
    });
    return NextResponse.json({ error: "validation_failed" }, { status: 400 });
  }

  // Refused here rather than after signature: a deal whose email cannot become a
  // tenant identity would otherwise be signed and invoiced, then stall forever.
  if (!tenantDomainFromEmail(contactEmail)) {
    await recordFunnelEvent({
      kind: "initiate_rejected",
      planCode: plan?.planCode ?? null,
      company,
      contactEmail,
      detail: { reason: "corporate_email_required" },
    });
    return NextResponse.json({ error: "corporate_email_required" }, { status: 400 });
  }

  // Billing is checked before the contract goes out, not after it is signed.
  const billable = await verifyLagoPlan(plan.planCode, amountCents);
  if (billable.configured && !billable.ok) {
    await recordFunnelEvent({
      kind: "initiate_rejected",
      planCode: plan.planCode,
      company,
      contactEmail,
      amountCents,
      detail: { reason: billable.error },
    });
    return NextResponse.json({ error: billable.error }, { status: 409 });
  }
  if (tribunal) {
    const addonBillable = await verifyLagoPlan(tribunal, tribunalCents);
    if (addonBillable.configured && !addonBillable.ok) {
      await recordFunnelEvent({
        kind: "initiate_rejected",
        planCode: tribunal,
        company,
        contactEmail,
        amountCents: tribunalCents,
        detail: { reason: addonBillable.error },
      });
      return NextResponse.json({ error: addonBillable.error }, { status: 409 });
    }
  }

  const cfg = libreSignConfig();
  if (!cfg) {
    await recordFunnelEvent({
      kind: "initiate_rejected",
      planCode: plan.planCode,
      company,
      contactEmail,
      amountCents,
      detail: { reason: "signing_not_configured" },
    });
    return NextResponse.json({ error: "signing_not_configured" }, { status: 501 });
  }

  const dealId = crypto.randomUUID();
  const createdAt = new Date().toISOString();
  const leadJson = JSON.stringify(
    typeof body.lead === "object" && body.lead !== null ? body.lead : {},
  ).slice(0, 8000);

  await insertDeal({
    id: dealId,
    planCode: plan.planCode,
    planName,
    amountCents,
    interval: plan.interval,
    connectTierId: plan.connectTierId,
    whiteLabel: plan.whiteLabel,
    company,
    contactName,
    contactEmail,
    leadJson,
  });
  if (tribunal) await setDealTribunal(dealId, tribunal, tribunalCents);
  await recordFunnelEvent({
    dealId,
    kind: "deal_created",
    planCode: plan.planCode,
    company,
    contactEmail,
    amountCents,
  });

  try {
    const { pdfBase64, signatureBox } = buildSignableContractPdf({
      dealId,
      company,
      contactName,
      contactEmail,
      planName,
      planCode: plan.planCode,
      amountCents,
      interval: plan.interval,
      whiteLabel: plan.whiteLabel,
      addons: tribunal ? [{ name: "TRIBUNAL", code: tribunal, amountCents: tribunalCents }] : [],
      createdAt,
    });
    const ref = await createSignatureRequest(cfg, {
      name: `RTFCT Agreement — ${company} (${planDisplayName(plan)})`,
      pdfBase64,
      signatureBox,
      signerEmail: contactEmail,
      signerName: contactName,
    });
    await markSignaturePending(dealId, ref.fileId, ref.uuid, ref.signRequestUuid);
    await recordFunnelEvent({
      dealId,
      kind: "signature_pending",
      planCode: plan.planCode,
      company,
      contactEmail,
      amountCents,
    });
    const notified = await notifySigners(cfg, ref.fileId, contactEmail);
    await recordFunnelEvent({
      dealId,
      kind: notified ? "signature_notify_sent" : "signature_notify_failed",
      planCode: plan.planCode,
      company,
      contactEmail,
      amountCents,
    });
    return NextResponse.json({ ok: true, dealId, state: "signature_pending" });
  } catch (err) {
    const message = err instanceof Error ? err.message : "signing_failed";
    await setDealError(dealId, message, "lead_received");
    await recordFunnelEvent({
      dealId,
      kind: "signature_request_failed",
      planCode: plan.planCode,
      company,
      contactEmail,
      amountCents,
      detail: { reason: "signing_request_failed" },
    });
    return NextResponse.json({ error: "signing_request_failed", dealId }, { status: 502 });
  }
}
