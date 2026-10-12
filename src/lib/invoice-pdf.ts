import fontkit from "@pdf-lib/fontkit";
import { PDFDocument, rgb, type PDFFont, type PDFPage } from "pdf-lib";

export interface InvoiceLine {
  description: string;
  period: string;
  qty: number;
  unitCents: number;
  costCents: number;
}

export interface InvoiceData {
  number: string;
  issueDate: string;
  dueDate: string;
  terms: string;
  ein: string;
  vat: string;
  recipient: {
    name: string;
    title: string;
    company: string;
    address1: string;
    address2: string;
    cityStateZip: string;
    country: string;
    phone: string;
  };
  wire: {
    beneficiary: string;
    beneficiaryAddress: string;
    bank: string;
    bankAddress: string;
    routing: string;
    account: string;
    swift: string;
  };
  lines: InvoiceLine[];
  subtotalCents: number;
  taxRate: number;
  taxCents: number;
  shippingCents: number;
  totalCents: number;
  currency: string;
}

export interface InvoiceAssets {
  template: ArrayBuffer;
  light: ArrayBuffer;
  regular: ArrayBuffer;
  medium: ArrayBuffer;
}

const INK = rgb(0.1, 0.1, 0.1);
const MAX_LINES = 5;

/** Template-style small caps: capitals at full size, lowercase as smaller capitals. */
function drawSmallCaps(page: PDFPage, text: string, x: number, y: number, size: number, font: PDFFont): void {
  let cursor = x;
  for (const ch of text) {
    const lower = ch !== ch.toUpperCase();
    const s = lower ? size * 0.8 : size;
    const glyph = ch.toUpperCase();
    page.drawText(glyph, { x: cursor, y, size: s, font, color: INK });
    cursor += font.widthOfTextAtSize(glyph, s);
  }
}

/** Largest size (down to min) at which text fits, so long invoice numbers shrink instead of truncating. */
function fitSize(text: string, font: PDFFont, size: number, maxWidth: number, min = 6): number {
  let s = size;
  while (s > min && font.widthOfTextAtSize(text, s) > maxWidth) s -= 0.25;
  return s;
}

function fitText(text: string, font: PDFFont, size: number, maxWidth: number): string {
  if (font.widthOfTextAtSize(text, size) <= maxWidth) return text;
  let out = text;
  while (out.length > 1 && font.widthOfTextAtSize(`${out}…`, size) > maxWidth) out = out.slice(0, -1);
  return `${out}…`;
}

/** Splits a dashed invoice number into two lines near its middle so it fits the left column. */
function splitNumber(value: string, font: PDFFont, size: number, maxWidth: number): string[] {
  if (font.widthOfTextAtSize(value, size) <= maxWidth) return [value];
  const parts = value.split("-");
  let best = 1;
  for (let i = 1; i < parts.length; i++) {
    const head = `${parts.slice(0, i).join("-")}-`;
    if (font.widthOfTextAtSize(head, size) <= maxWidth) best = i;
  }
  return [`${parts.slice(0, best).join("-")}-`, parts.slice(best).join("-")];
}

export function formatMoney(cents: number, currency: string): string {
  return (cents / 100).toLocaleString("en-US", { style: "currency", currency: currency || "USD" });
}

/** Fills Anthony's billing template (public/invoice-assets) with one invoice. */
export async function renderInvoicePdf(data: InvoiceData, assets: InvoiceAssets): Promise<Uint8Array> {
  const doc = await PDFDocument.load(assets.template);
  doc.registerFontkit(fontkit);
  const light = await doc.embedFont(assets.light, { subset: true });
  const regular = await doc.embedFont(assets.regular, { subset: true });
  const medium = await doc.embedFont(assets.medium, { subset: true });
  const page = doc.getPage(0);
  doc.setTitle(`CIVITAS GROUP LLC invoice ${data.number}`);
  doc.setAuthor("CIVITAS GROUP LLC");

  const meta: Array<[string, number]> = [
    [data.number, 679.5],
    [data.issueDate, 668.5],
    [data.terms, 657.5],
    [data.dueDate, 646.5],
    [data.ein, 613.5],
    [data.vat, 602.5],
  ];
  for (const [value, y] of meta) {
    const size = fitSize(value, light, 9, 250);
    drawSmallCaps(page, fitText(value, light, size, 250), 329, y, size, light);
  }

  const r = data.recipient;
  drawSmallCaps(page, fitText(r.name, light, 10, 165), 40, 556.5, 10, light);
  const recipientRows: Array<[string, number]> = [
    [r.title, 545.3],
    [r.company, 534.3],
    [r.address1, 512.3],
    [r.address2, 501.3],
    [r.cityStateZip, 490.3],
    [r.country, 479.3],
    [r.phone, 457.3],
  ];
  for (const [value, y] of recipientRows) if (value) drawSmallCaps(page, fitText(value, light, 9, 165), 40, y, 9, light);

  const w = data.wire;
  const wireRows: Array<[string, number]> = [
    [w.beneficiary, 547.3],
    [w.beneficiaryAddress, 536.3],
    [w.bank, 525.3],
    [w.bankAddress, 514.3],
    [w.routing, 503.3],
    [w.account, 492.3],
    [w.swift, 481.3],
  ];
  for (const [value, y] of wireRows) {
    const size = fitSize(value, light, 9, 178);
    drawSmallCaps(page, fitText(value, light, size, 178), 399, y, size, light);
  }

  splitNumber(data.number, light, 7, 178).forEach((line, i) =>
    page.drawText(line, { x: 399, y: 468.5 - i * 8.5, size: 7, font: light, color: INK }),
  );

  const numberLines = splitNumber(data.number, light, 8, 170);
  numberLines.forEach((line, i) => page.drawText(line, { x: 42, y: 403.9 - i * 10, size: 8, font: light, color: INK }));

  data.lines.slice(0, MAX_LINES).forEach((line, i) => {
    const y = 403.9 - i * 27;
    drawSmallCaps(page, fitText(line.description, light, 9, 150), 222.6, y, 9, light);
    if (line.period) page.drawText(fitText(line.period, light, 6.5, 150), { x: 222.6, y: y - 9, size: 6.5, font: light, color: INK });
    page.drawText(String(line.qty), { x: 382.9, y, size: 9, font: light, color: INK });
    page.drawText(formatMoney(line.unitCents, data.currency), { x: 436.9, y, size: 9, font: light, color: INK });
    page.drawText(formatMoney(line.costCents, data.currency), { x: 509.9, y, size: 9, font: light, color: INK });
  });

  page.drawText(formatMoney(data.subtotalCents, data.currency), { x: 509.9, y: 267.9, size: 9, font: regular, color: INK });
  page.drawText(`${data.taxRate.toFixed(2)}%`, { x: 436.9, y: 239.9, size: 9, font: light, color: INK });
  page.drawText(formatMoney(data.taxCents, data.currency), { x: 509.9, y: 239.9, size: 9, font: light, color: INK });
  page.drawText(formatMoney(data.shippingCents, data.currency), { x: 509.9, y: 212.9, size: 9, font: light, color: INK });
  page.drawText(formatMoney(data.totalCents, data.currency), { x: 509.9, y: 182.4, size: 11, font: medium, color: INK });

  return doc.save();
}
