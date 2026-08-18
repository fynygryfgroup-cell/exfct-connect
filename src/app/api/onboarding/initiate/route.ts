import { NextResponse } from "next/server";
import { resolveOnboardingPlan } from "@/lib/onboarding-plans";
import { buildContractPdfBase64 } from "@/lib/onboarding-contract";
import { createSignatureRequest, libreSignConfig } from "@/lib/libresign";
import { verifyLagoPlan } from "@/lib/lago";
import { insertDeal, markSignaturePending, setDealError } from "@/lib/onboarding-store";
import { tenantDomainFromEmail } from "@/lib/tenant-domain";

export const runtime = "edge";

function bearerOk(request: Request): boolean {
  const expected = process.env.BEARER_TOKEN?.trim();
  if (!expected) return false;
  const header = request.headers.get("authorization") ?? "";
  const provided = header.startsWith("Bearer ") ? header.slice(7).trim() : "";
  if (provided.length !== expected.length) return false;
  let diff = 0;
  for (let i = 0; i < expected.length; i++) diff |= provided.charCodeAt(i) ^ expected.charCodeAt(i);
  return diff === 0;
}

type InitiateBody = {
  planCode?: unknown;
  planName?: unknown;
  amountCents?: unknown;
  interval?: unknown;
  company?: unknown;
  contactName?: unknown;
  contactEmail?: unknown;
  lead?: unknown;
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

  const plan = resolveOnboardingPlan(body.planCode);
  const company = str(body.company);
  const contactName = str(body.contactName);
  const contactEmail = str(body.contactEmail).toLowerCase();
  const planName = str(body.planName) || plan?.planCode || "";
  const amountCents = typeof body.amountCents === "number" ? body.amountCents : NaN;

  if (
    !plan ||
    !company ||
    !contactName ||
    !EMAIL.test(contactEmail) ||
    !Number.isInteger(amountCents) ||
    amountCents <= 0
  ) {
    return NextResponse.json({ error: "validation_failed" }, { status: 400 });
  }

  // Refused here rather than after signature: a deal whose email cannot become a
  // tenant identity would otherwise be signed and invoiced, then stall forever.
  if (!tenantDomainFromEmail(contactEmail)) {
    return NextResponse.json({ error: "corporate_email_required" }, { status: 400 });
  }

  // Billing is checked before the contract goes out, not after it is signed.
  const billable = await verifyLagoPlan(plan.planCode, amountCents);
  if (billable.configured && !billable.ok) {
    return NextResponse.json({ error: billable.error }, { status: 409 });
  }

  const cfg = libreSignConfig();
  if (!cfg) return NextResponse.json({ error: "signing_not_configured" }, { status: 501 });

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

  try {
    const pdfBase64 = buildContractPdfBase64({
      dealId,
      company,
      contactName,
      contactEmail,
      planName,
      planCode: plan.planCode,
      amountCents,
      interval: plan.interval,
      whiteLabel: plan.whiteLabel,
      createdAt,
    });
    const ref = await createSignatureRequest(cfg, {
      name: `RTFCT Agreement — ${company} (${plan.planCode})`,
      pdfBase64,
      signerEmail: contactEmail,
      signerName: contactName,
    });
    await markSignaturePending(dealId, ref.fileId, ref.uuid, ref.signRequestUuid);
    return NextResponse.json({ ok: true, dealId, state: "signature_pending" });
  } catch (err) {
    const message = err instanceof Error ? err.message : "signing_failed";
    await setDealError(dealId, message, "lead_received");
    return NextResponse.json({ error: "signing_request_failed", dealId }, { status: 502 });
  }
}
