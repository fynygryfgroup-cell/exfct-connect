import { NextResponse } from "next/server";
import { bearerOk } from "@/lib/auth";
import { renderInvoicePdf, type InvoiceData } from "@/lib/invoice-pdf";
import { getDeal } from "@/lib/onboarding-store";

export const runtime = "edge";

const ASSETS = ["invoice-template.pdf", "Montserrat-Light.ttf", "Montserrat-Regular.ttf", "Montserrat-Medium.ttf"];
const PENDING = "Provided separately";

interface LagoFee {
  units: string;
  amount_cents: number;
  precise_unit_amount: string;
  from_date: string | null;
  to_date: string | null;
  item: { name: string; invoice_display_name: string | null };
}

interface LagoInvoice {
  number: string;
  issuing_date: string;
  payment_due_date: string;
  net_payment_term: number;
  currency: string;
  fees_amount_cents: number;
  taxes_amount_cents: number;
  total_amount_cents: number;
  applied_taxes?: Array<{ tax_rate: number }>;
  subscriptions?: Array<{ plan_code: string }>;
  fees: LagoFee[];
  customer: {
    external_id: string;
    name: string | null;
    firstname: string | null;
    lastname: string | null;
    phone: string | null;
    address_line1: string | null;
    address_line2: string | null;
    city: string | null;
    state: string | null;
    zipcode: string | null;
    country: string | null;
  };
}

const mdy = (iso: string) => {
  const [y, m, d] = iso.slice(0, 10).split("-");
  return `${m}-${d}-${y}`;
};
const ymd = (iso: string) => iso.slice(0, 10).replaceAll("-", "");
const env = (name: string, fallback = PENDING) => process.env[name]?.trim() || fallback;

/** RAD04-07-02-RTFCT-<PLAN>-<from>-<to>-<customer seq>-<invoice seq>, the last two taken from Lago's number so it stays unique. */
function invoiceNumber(inv: LagoInvoice): string {
  const fee = inv.fees.find((f) => f.from_date && f.to_date);
  const plan = inv.subscriptions?.[0]?.plan_code?.replace(/_(monthly|yearly)$/, "").replaceAll("_", "-").toUpperCase();
  if (!fee || !plan) return inv.number;
  return `RAD04-07-02-RTFCT-${plan}-${ymd(fee.from_date!)}-${ymd(fee.to_date!)}-${inv.number.split("-").slice(-2).join("-")}`;
}

function period(fee: LagoFee): string {
  if (!fee.from_date || !fee.to_date) return "";
  return `Service period ${mdy(fee.from_date)} to ${mdy(fee.to_date)}`;
}

export async function GET(request: Request): Promise<Response> {
  if (!bearerOk(request)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const lagoId = new URL(request.url).searchParams.get("lagoId")?.trim() ?? "";
  if (!/^[0-9a-f-]{36}$/.test(lagoId)) return NextResponse.json({ error: "missing_lago_id" }, { status: 400 });

  const base = process.env.LAGO_API_URL?.replace(/\/$/, "");
  const key = process.env.LAGO_API_KEY;
  if (!base || !key) return NextResponse.json({ error: "lago_not_configured" }, { status: 503 });
  const res = await fetch(`${base}/api/v1/invoices/${lagoId}`, { headers: { Authorization: `Bearer ${key}` } });
  if (!res.ok) return NextResponse.json({ error: "lago_invoice_not_found", status: res.status }, { status: 404 });
  const inv = ((await res.json()) as { invoice: LagoInvoice }).invoice;

  const deal = await getDeal(inv.customer.external_id);
  const c = inv.customer;
  const contact = deal?.contactName || [c.firstname, c.lastname].filter(Boolean).join(" ");
  const cityStateZip = [c.city, [c.state, c.zipcode].filter(Boolean).join(" ")].filter(Boolean).join(", ");

  const data: InvoiceData = {
    number: invoiceNumber(inv),
    issueDate: mdy(inv.issuing_date),
    dueDate: mdy(inv.payment_due_date),
    terms: inv.net_payment_term > 0 ? `Net ${inv.net_payment_term}` : "Due on receipt",
    ein: env("INVOICE_EIN", ""),
    vat: env("INVOICE_VAT", "N/A"),
    recipient: {
      name: contact,
      title: "",
      company: deal?.company || c.name || "",
      address1: c.address_line1 ?? "",
      address2: c.address_line2 ?? "",
      cityStateZip,
      country: c.country ?? "",
      phone: c.phone ?? "",
    },
    wire: {
      beneficiary: env("WIRE_BENEFICIARY", "CIVITAS GROUP LLC"),
      beneficiaryAddress: env("WIRE_BENEFICIARY_ADDRESS", "8 The Green Ste B, Dover DE 19901"),
      bank: env("WIRE_BANK", "Mercury Bank"),
      bankAddress: env("WIRE_BANK_ADDRESS"),
      routing: env("WIRE_ROUTING"),
      account: env("WIRE_ACCOUNT"),
      swift: env("WIRE_SWIFT"),
    },
    lines: inv.fees.map((f) => ({
      description: f.item.invoice_display_name || f.item.name,
      period: period(f),
      qty: Number(f.units),
      unitCents: Math.round(Number(f.precise_unit_amount) * 100),
      costCents: f.amount_cents,
    })),
    subtotalCents: inv.fees_amount_cents,
    taxRate: inv.applied_taxes?.[0]?.tax_rate ?? 0,
    taxCents: inv.taxes_amount_cents,
    shippingCents: 0,
    totalCents: inv.total_amount_cents,
    currency: inv.currency,
  };

  const origin = new URL(request.url).origin;
  const [template, light, regular, medium] = (await Promise.all(
    ASSETS.map(async (name) => {
      const r = await fetch(`${origin}/invoice-assets/${name}`);
      if (!r.ok) throw new Error(`invoice_asset_missing:${name}`);
      return r.arrayBuffer();
    }),
  )) as [ArrayBuffer, ArrayBuffer, ArrayBuffer, ArrayBuffer];
  const pdf = await renderInvoicePdf(data, { template, light, regular, medium });
  return new Response(pdf as unknown as BodyInit, {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${data.number}.pdf"`,
      "X-Invoice-Number": data.number,
    },
  });
}
