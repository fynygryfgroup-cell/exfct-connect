/**
 * Minimal, dependency-free PDF writer for the Edge runtime.
 *
 * LibreSign only needs a valid, flattened PDF to attach signatures to, so this
 * renders plain text into paginated Letter-size pages using the standard
 * Helvetica Type1 font (no font embedding, no external libraries). It is not a
 * general-purpose layout engine — it wraps text to a fixed column and paginates.
 */

const PAGE_WIDTH = 612;
const PAGE_HEIGHT = 792;
const MARGIN = 54;
const FONT_SIZE = 9;
const LEADING = 12;
const MAX_CHARS_PER_LINE = 95;
const LINES_PER_PAGE = Math.floor((PAGE_HEIGHT - MARGIN * 2) / LEADING);

/** Escape the three characters that are special inside a PDF text string. */
function escapePdfText(value: string): string {
  return value.replace(/[\\()]/g, "\\$&");
}

/** Drop non-ASCII so the base 14 WinAnsi Helvetica encoding stays valid. */
function toAscii(value: string): string {
  return value.replace(/[^\x20-\x7E\n\r\t]/g, (ch) => {
    if (ch === "\u2018" || ch === "\u2019") return "'";
    if (ch === "\u201C" || ch === "\u201D") return '"';
    if (ch === "\u2013" || ch === "\u2014") return "-";
    return "";
  });
}

/** Greedy word-wrap a single paragraph to the fixed character column. */
function wrapParagraph(paragraph: string): string[] {
  const words = paragraph.split(/\s+/).filter(Boolean);
  if (words.length === 0) return [""];
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (candidate.length <= MAX_CHARS_PER_LINE) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      if (word.length > MAX_CHARS_PER_LINE) {
        // Hard-break an over-long token (e.g. a URL) across lines.
        let rest = word;
        while (rest.length > MAX_CHARS_PER_LINE) {
          lines.push(rest.slice(0, MAX_CHARS_PER_LINE));
          rest = rest.slice(MAX_CHARS_PER_LINE);
        }
        current = rest;
      } else {
        current = word;
      }
    }
  }
  if (current) lines.push(current);
  return lines;
}

/** Turn the full document text into wrapped lines, preserving blank lines. */
function layoutLines(text: string): string[] {
  const ascii = toAscii(text).replace(/\r\n/g, "\n").replace(/\t/g, "    ");
  const out: string[] = [];
  for (const paragraph of ascii.split("\n")) {
    if (paragraph.trim() === "") {
      out.push("");
      continue;
    }
    for (const line of wrapParagraph(paragraph)) out.push(line);
  }
  return out;
}

function paginate(lines: string[]): string[][] {
  const pages: string[][] = [];
  for (let i = 0; i < lines.length; i += LINES_PER_PAGE) {
    pages.push(lines.slice(i, i + LINES_PER_PAGE));
  }
  return pages.length > 0 ? pages : [[""]];
}

function contentStream(lines: string[]): string {
  const startY = PAGE_HEIGHT - MARGIN;
  const body = lines
    .map((line) => `(${escapePdfText(line)}) Tj 0 -${LEADING} Td`)
    .join("\n");
  return `BT /F1 ${FONT_SIZE} Tf ${MARGIN} ${startY} Td ${LEADING} TL\n${body}\nET`;
}

/**
 * Render `text` into a valid PDF and return it base64-encoded. Cross-reference
 * offsets are tracked as bytes are appended so the table is always correct.
 */
export function renderTextPdfBase64(text: string): string {
  return renderPagesBase64(paginate(layoutLines(text)));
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
export function renderSignablePdf(
  text: string,
  label = "CLIENT SIGNATURE",
): { pdfBase64: string; signatureBox: SignatureBox } {
  const lines = layoutLines(text);
  const blockLines = SIGNATURE_BOX_LINES + 3;
  const used = lines.length % LINES_PER_PAGE;
  if (used !== 0 && LINES_PER_PAGE - used < blockLines) {
    while (lines.length % LINES_PER_PAGE !== 0) lines.push("");
  }
  lines.push("", label);
  const boxStart = lines.length;
  for (let i = 0; i < SIGNATURE_BOX_LINES; i++) lines.push("");
  lines.push("Signed electronically via LibreSign.");

  const pageIndex = Math.floor(boxStart / LINES_PER_PAGE);
  const lineOnPage = boxStart % LINES_PER_PAGE;
  return {
    pdfBase64: renderPagesBase64(paginate(lines)),
    signatureBox: {
      page: pageIndex + 1,
      left: MARGIN,
      top: MARGIN + lineOnPage * LEADING - LEADING + 4,
      width: SIGNATURE_BOX_WIDTH,
      height: SIGNATURE_BOX_LINES * LEADING,
    },
  };
}

function renderPagesBase64(pages: string[][]): string {

  // Object numbering: 1 = Catalog, 2 = Pages, 3 = Font, then per page a Page
  // object and its Contents object.
  const pageObjNums: number[] = [];
  const contentObjNums: number[] = [];
  let next = 4;
  for (let i = 0; i < pages.length; i++) {
    pageObjNums.push(next++);
    contentObjNums.push(next++);
  }
  const totalObjects = next - 1;

  const objects: string[] = [];
  objects[1] = `<< /Type /Catalog /Pages 2 0 R >>`;
  objects[2] = `<< /Type /Pages /Kids [${pageObjNums
    .map((n) => `${n} 0 R`)
    .join(" ")}] /Count ${pages.length} >>`;
  objects[3] = `<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>`;
  for (let i = 0; i < pages.length; i++) {
    const pageNum = pageObjNums[i] as number;
    const contentNum = contentObjNums[i] as number;
    objects[pageNum] =
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_WIDTH} ${PAGE_HEIGHT}] ` +
      `/Resources << /Font << /F1 3 0 R >> >> /Contents ${contentNum} 0 R >>`;
    const stream = contentStream(pages[i] as string[]);
    objects[contentNum] = `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`;
  }

  let pdf = "%PDF-1.4\n";
  const offsets: number[] = new Array(totalObjects + 1).fill(0);
  for (let num = 1; num <= totalObjects; num++) {
    offsets[num] = pdf.length;
    pdf += `${num} 0 obj\n${objects[num]}\nendobj\n`;
  }

  const xrefOffset = pdf.length;
  pdf += `xref\n0 ${totalObjects + 1}\n`;
  pdf += `0000000000 65535 f \n`;
  for (let num = 1; num <= totalObjects; num++) {
    pdf += `${String(offsets[num]).padStart(10, "0")} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${totalObjects + 1} /Root 1 0 R >>\n`;
  pdf += `startxref\n${xrefOffset}\n%%EOF`;

  // Latin1 -> base64 (each char code is a single byte in this ASCII PDF).
  let binary = "";
  for (let i = 0; i < pdf.length; i++) binary += String.fromCharCode(pdf.charCodeAt(i) & 0xff);
  return btoa(binary);
}
