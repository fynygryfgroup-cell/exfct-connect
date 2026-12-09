/**
 * Opens a deal and sends its assembled packet (Order Form + MSA v2.6 + schedules)
 * to LibreSign. Shared by the bearer-authenticated API and the public order page.
 */
import { NextResponse } from "next/server";
import { recordFunnelEvent } from "@/lib/funnel";
import { isTribunalSku, planDisplayName, resolveAddOn, resolveOnboardingPlan } from "@/lib/onboarding-plans";
import { buildOrderFormText, buildSignableContractPdf, parseDealOptions, schedulesForDeal } from "@/lib/onboarding-contract";
import { placeholderSchedules } from "@/lib/legal";
import { libreSignConfig, notifySigners, signingUrl } from "@/lib/libresign";
import { createSigning, newPacketProvider, type SigningRef } from "@/lib/signing";
import { EMAIL_BRAND_KITS } from "@/lib/email/brands";
import { brandForHost, sendBrandedEmail } from "@/lib/email/send";
import { loadPdfFonts } from "@/lib/pdf";
import { verifyStripePlan, resolvePromotionCode } from "@/lib/stripe-deal-billing";
import { insertDeal, markSchedulesAssembled, setDealError, setDealTribunal, setOrderFormText } from "@/lib/onboarding-store";
import { tenantDomainFromEmail } from "@/lib/tenant-domain";

export type InitiateBody = {
  planCode?: unknown;
  planName?: unknown;
  amountCents?: unknown;
  interval?: unknown;
  company?: unknown;
  contactName?: unknown;
  contactEmail?: unknown;
  lead?: unknown;
  /** Add-ons as `{ code: "<sku>-<interval>", amountCents }`, at most one TRIBUNAL. */
  addons?: unknown;
  /** Configurator selections: `{ bundle, forensic, dedicatedInfra, retentionDays }`. */
  options?: unknown;
  /** Optional Stripe promotion code the customer typed; applied to the subscription once signed. */
  promotionCode?: unknown;
};

function str(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function initiateDeal(body: InitiateBody, origin: string): Promise<Response> {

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
  const requested = Array.isArray(body.addons) ? (body.addons as { code?: unknown; amountCents?: unknown }[]) : [];
  const addons = plan
    ? requested.map((a) => ({ addon: resolveAddOn(a.code, plan), amountCents: typeof a.amountCents === "number" ? a.amountCents : NaN }))
    : [];
  const tribunalAddons = addons.filter((a) => a.addon && isTribunalSku(a.addon.sku));
  const addonsValid =
    addons.every((a) => a.addon !== null && Number.isInteger(a.amountCents) && a.amountCents > 0) &&
    new Set(addons.map((a) => a.addon?.sku)).size === addons.length &&
    tribunalAddons.length <= 1;
  const contractAddons = addons.flatMap((a) => (a.addon ? [{ name: a.addon.name, code: a.addon.code, amountCents: a.amountCents }] : []));
  const tribunal = contractAddons.find((a) => isTribunalSku(a.code.replace(/-(monthly|yearly)$/, ""))) ?? null;
  const otherAddons = contractAddons.filter((a) => a !== tribunal);
  const hasSku = (sku: string) => contractAddons.some((a) => a.code.replace(/-(monthly|yearly)$/, "") === sku);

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
  const billable = await verifyStripePlan(plan.planCode, amountCents);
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
  for (const addon of contractAddons) {
    const addonBillable = await verifyStripePlan(addon.code, addon.amountCents);
    if (addonBillable.configured && !addonBillable.ok) {
      await recordFunnelEvent({
        kind: "initiate_rejected",
        planCode: addon.code,
        company,
        contactEmail,
        amountCents: addon.amountCents,
        detail: { reason: addonBillable.error },
      });
      return NextResponse.json({ error: addonBillable.error }, { status: 409 });
    }
  }

  const promoCode = typeof body.promotionCode === "string" ? body.promotionCode.trim().slice(0, 64) : "";
  let promotionCodeId: string | null = null;
  if (promoCode) {
    const promo = await resolvePromotionCode(promoCode);
    if (promo.configured && !promo.ok) {
      await recordFunnelEvent({
        kind: "initiate_rejected",
        planCode: plan.planCode,
        company,
        contactEmail,
        amountCents,
        detail: { reason: promo.error },
      });
      return NextResponse.json({ error: promo.error }, { status: 400 });
    }
    if (promo.configured) promotionCodeId = promo.id;
  }

  const parsedOptions = parseDealOptions(body.options);
  const options = {
    ...parsedOptions,
    forensic: Boolean(parsedOptions.forensic) || hasSku("forensic"),
    dedicatedInfra: Boolean(parsedOptions.dedicatedInfra) || hasSku("dedicated-infra"),
  };
  const schedules = schedulesForDeal({ planCode: plan.planCode, interval: plan.interval, addons: contractAddons, options });
  // Binding schedule text is operator-supplied; never send placeholders for signature in production.
  const unfinished = placeholderSchedules(schedules);
  if (unfinished.length > 0 && process.env.ALLOW_PLACEHOLDER_SCHEDULES?.trim() !== "1") {
    await recordFunnelEvent({
      kind: "initiate_rejected",
      planCode: plan.planCode,
      company,
      contactEmail,
      amountCents,
      detail: { reason: "schedules_not_final", schedules: unfinished },
    });
    return NextResponse.json({ error: "schedules_not_final", schedules: unfinished }, { status: 503 });
  }

  const provider = newPacketProvider();
  if (!provider) {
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
    optionsJson: JSON.stringify({
      ...options,
      ...(otherAddons.length ? { addons: otherAddons.map((a) => ({ code: a.code, amountCents: a.amountCents })) } : {}),
      ...(promotionCodeId ? { promotionCodeId } : {}),
    }),
  });
  if (tribunal) await setDealTribunal(dealId, tribunal.code, tribunal.amountCents);
  await recordFunnelEvent({
    dealId,
    kind: "deal_created",
    planCode: plan.planCode,
    company,
    contactEmail,
    amountCents,
  });

  try {
    const fonts = await loadPdfFonts(origin);
    const orderForm = {
      dealId,
      company,
      contactName,
      contactEmail,
      planName,
      planCode: plan.planCode,
      amountCents,
      interval: plan.interval,
      whiteLabel: plan.whiteLabel,
      addons: contractAddons,
      options,
      createdAt,
    };
    await setOrderFormText(dealId, buildOrderFormText(orderForm));
    const { pdfBase64, signatureBox, schedules: attached } = await buildSignableContractPdf(orderForm, fonts);
    const brand = brandForHost(new URL(origin).host);
    const ref = await createSigning(provider, {
      dealId,
      name: `${EMAIL_BRAND_KITS[brand].display} Agreement — ${company} (${planDisplayName(plan)})`,
      pdfBase64,
      signatureBox,
      signerEmail: contactEmail,
      signerName: contactName,
    });
    await markSchedulesAssembled(dealId, ref, attached);
    const mailed = ref.signRequestUuid
      ? await sendBrandedEmail({
          event: "signature_request",
          to: contactEmail,
          template: "signature-request",
          brand,
          fields: {
            "contact-name": contactName,
            company,
            agreement: "Order Form and Master Services Agreement",
            // Documenso signs inside Connect, so its link opens REVIEW first; LibreSign links to its own page.
            "sign-url": signLink(origin, dealId, ref),
            "tier-name": planName,
          },
        })
      : "not_configured";
    // Never leave the signer without a link: fall back to LibreSign's own email. Documenso sends none.
    const libreCfg = ref.provider === "libresign" ? libreSignConfig() : null;
    const fallback =
      mailed === "sent" || !libreCfg || ref.fileId === null ? false : await notifySigners(libreCfg, ref.fileId, contactEmail);
    await recordFunnelEvent({
      dealId,
      kind: mailed === "sent" ? "signature_request_sent" : "signature_request_fallback",
      planCode: plan.planCode,
      company,
      contactEmail,
      amountCents,
      detail: { mailed, fallback },
    });
    await recordFunnelEvent({
      dealId,
      kind: "schedules_assembled",
      planCode: plan.planCode,
      company,
      contactEmail,
      amountCents,
      detail: { schedules: attached },
    });
    return NextResponse.json({ ok: true, dealId, state: "schedules_assembled", schedules: attached });
  } catch (err) {
    const message = err instanceof Error ? err.message : "signing_failed";
    await setDealError(dealId, message, "plan_configured");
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

function signLink(origin: string, dealId: string, ref: SigningRef): string {
  const libreCfg = libreSignConfig();
  if (ref.provider === "libresign" && libreCfg && ref.signRequestUuid) return signingUrl(libreCfg, ref.signRequestUuid);
  return `${origin}/legal/${dealId}`;
}
