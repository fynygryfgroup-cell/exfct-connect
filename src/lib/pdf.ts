/**
 * Signing-package PDF writer for the Edge runtime.
 *
 * Renders plain text into paginated Letter-size pages in embedded Montserrat,
 * black on white so the signed copy prints cleanly. The signing page shows it
 * inverted (white on obsidian) on screen only. Lines with no lowercase letters
 * are section headers and use the medium weight.
 */
import fontkit from "@pdf-lib/fontkit";
import { PDFDocument, rgb, type PDFFont } from "pdf-lib";

const PAGE_WIDTH = 612;
const PAGE_HEIGHT = 792;
const MARGIN = 54;
const FONT_SIZE = 9;
const LEADING = 12;
const COLUMN_WIDTH = PAGE_WIDTH - MARGIN * 2;
const LINES_PER_PAGE = Math.floor((PAGE_HEIGHT - MARGIN * 2) / LEADING);
const INK = rgb(0.02, 0.02, 0.02);

export interface PdfFonts {
  regular: ArrayBuffer;
  medium: ArrayBuffer;
}

/** Montserrat is served with the invoice assets from Connect's own origin. */
export async function loadPdfFonts(origin: string): Promise<PdfFonts> {
  const load = async (name: string) => {
    const r = await fetch(`${origin}/invoice-assets/${name}`);
    if (!r.ok) throw new Error(`pdf_font_missing:${name}`);
    return r.arrayBuffer();
  };
  const [regular, medium] = await Promise.all([load("Montserrat-Regular.ttf"), load("Montserrat-Medium.ttf")]);
  return { regular, medium };
}

function isHeader(line: string): boolean {
  return /[A-Z]/.test(line) && !/[a-z]/.test(line);
}

/** Greedy word-wrap a single paragraph to the column width. */
function wrapParagraph(paragraph: string, font: PDFFont): string[] {
  const fits = (s: string) => font.widthOfTextAtSize(s, FONT_SIZE) <= COLUMN_WIDTH;
  const indent = paragraph.match(/^\s*/)?.[0] ?? "";
  const words = paragraph.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [""];
  const lines: string[] = [];
  let current = indent;
  for (const word of words) {
    const candidate = current.trim() ? `${current} ${word}` : `${indent}${word}`;
    if (fits(candidate)) {
      current = candidate;
      continue;
    }
    if (current.trim()) lines.push(current);
    let rest = word;
    // Hard-break an over-long token (e.g. a URL) across lines.
    while (!fits(rest)) {
      let cut = rest.length - 1;
      while (cut > 1 && !fits(rest.slice(0, cut))) cut--;
      lines.push(rest.slice(0, cut));
      rest = rest.slice(cut);
    }
    current = rest;
  }
  if (current.trim()) lines.push(current);
  return lines;
}

function layoutLines(text: string, fonts: { regular: PDFFont; medium: PDFFont }): string[] {
  const out: string[] = [];
  for (const paragraph of text.replace(/\r\n/g, "\n").replace(/\t/g, "    ").split("\n")) {
    if (paragraph.trim() === "") {
      out.push("");
      continue;
    }
    out.push(...wrapParagraph(paragraph, isHeader(paragraph) ? fonts.medium : fonts.regular));
  }
  return out;
}

async function openDoc(fonts: PdfFonts) {
  const doc = await PDFDocument.create();
  doc.registerFontkit(fontkit);
  const regular = await doc.embedFont(fonts.regular, { subset: true });
  const medium = await doc.embedFont(fonts.medium, { subset: true });
  return { doc, regular, medium };
}

async function renderPages(
  doc: PDFDocument,
  lines: string[],
  fonts: { regular: PDFFont; medium: PDFFont },
): Promise<string> {
  for (let i = 0; i < Math.max(lines.length, 1); i += LINES_PER_PAGE) {
    const page = doc.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
    lines.slice(i, i + LINES_PER_PAGE).forEach((line, n) => {
      if (!line) return;
      page.drawText(line, {
        x: MARGIN,
        y: PAGE_HEIGHT - MARGIN - n * LEADING,
        size: FONT_SIZE,
        font: isHeader(line) ? fonts.medium : fonts.regular,
        color: INK,
      });
    });
  }
  return doc.saveAsBase64();
}

/** Render `text` into a PDF and return it base64-encoded. */
export async function renderTextPdfBase64(text: string, pdfFonts: PdfFonts): Promise<string> {
  const { doc, ...fonts } = await openDoc(pdfFonts);
  return renderPages(doc, layoutLines(text, fonts), fonts);
}

/** Where the signer's box sits, in PDF points measured from the page's top-left. */
export interface SignatureBox {
  /** 1-based page number. */
  page: number;
  left: number;
  top: number;
  width: number;
  height: number;
}

const SIGNATURE_BOX_LINES = 6;
const SIGNATURE_BOX_WIDTH = 240;

/**
 * Render `text` followed by a client signature block, and return where that block
 * sits so the e-signature request can place a signature field on it. The block is
 * never split across pages.
 */
export async function renderSignablePdf(
  text: string,
  pdfFonts: PdfFonts,
  label = "CLIENT SIGNATURE",
): Promise<{ pdfBase64: string; signatureBox: SignatureBox }> {
  const { doc, ...fonts } = await openDoc(pdfFonts);
  const lines = layoutLines(text, fonts);
  const blockLines = SIGNATURE_BOX_LINES + 3;
  const used = lines.length % LINES_PER_PAGE;
  if (used !== 0 && LINES_PER_PAGE - used < blockLines) {
    while (lines.length % LINES_PER_PAGE !== 0) lines.push("");
  }
  lines.push("", label);
  const boxStart = lines.length;
  for (let i = 0; i < SIGNATURE_BOX_LINES; i++) lines.push("");
  lines.push("Signed electronically through EXFCT.");

  const pageIndex = Math.floor(boxStart / LINES_PER_PAGE);
  const lineOnPage = boxStart % LINES_PER_PAGE;
  return {
    pdfBase64: await renderPages(doc, lines, fonts),
    signatureBox: {
      page: pageIndex + 1,
      left: MARGIN,
      top: MARGIN + lineOnPage * LEADING - LEADING + 4,
      width: SIGNATURE_BOX_WIDTH,
      height: SIGNATURE_BOX_LINES * LEADING,
    },
  };
}
