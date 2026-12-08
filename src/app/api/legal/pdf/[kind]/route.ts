import { NextResponse } from "next/server";

export const runtime = "edge";

const KINDS = ["privacy", "terms", "msa", "cancellation", "co", "ca", "tx"] as const;
type LegalPdfKind = (typeof KINDS)[number];

function isKind(value: string): value is LegalPdfKind {
  return KINDS.includes(value as LegalPdfKind);
}

function pdfEscape(value: string): string {
  return value.replace(/[()\\]/g, "\\$&");
}

const DOC_LABELS: Record<LegalPdfKind, string> = {
  privacy: "Privacy Notice · CIVITAS GROUP LLC (EXFCT)",
  terms: "Terms of Service · CIVITAS GROUP LLC (EXFCT)",
  msa: "Master Services Agreement v2.6 (October 2026) · CIVITAS GROUP LLC",
  cancellation: "Return & Cancellation Policy · CIVITAS GROUP LLC (EXFCT)",
  co: "Regulatory Disclosure · Colorado mandate alignment",
  ca: "Regulatory Disclosure · California mandate alignment",
  tx: "Regulatory Disclosure · Texas mandate alignment",
};

export async function GET(_request: Request, context: { params: { kind: string } }): Promise<Response> {
  const kind = context.params.kind;
  if (!isKind(kind)) {
    return NextResponse.json({ error: "unknown_document_kind" }, { status: 404 });
  }

  const label = DOC_LABELS[kind];
  const lines = [
    label,
    "AUTHORITATIVE RENDER · EXFCT Sovereign Disclosure Layer",
    "This PDF is generated for GC-grade portability. The binding HTML route remains canonical when versions diverge.",
    "",
    kind === "msa"
      ? "For full agreement text refer to published MSA excerpt at https://exfct.com/legal/msa"
      : `Document class: ${kind.toUpperCase()}`,
  ];

  const text = lines.map(pdfEscape).join(") Tj\n0 -20 Td\n(");
  const stream = `BT /F1 11 Tf 72 740 Td (${text}) Tj ET`;
  const objects = [
    "1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj",
    "2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj",
    "3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >> endobj",
    "4 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj",
    `5 0 obj << /Length ${stream.length} >> stream\n${stream}\nendstream endobj`,
  ];
  const pdf = `%PDF-1.4\n${objects.join("\n")}\n%%EOF`;
  const filename = `CIVITAS-EXFCT-${kind}.pdf`;

  return new Response(pdf, {
    headers: {
      "content-type": "application/pdf",
      "content-disposition": `attachment; filename="${filename}"`,
    },
  });
}
