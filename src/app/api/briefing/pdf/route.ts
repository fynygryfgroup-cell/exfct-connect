export const runtime = "edge";

function pdfEscape(value: string): string {
  return value.replace(/[()\\]/g, "\\$&");
}

export async function GET(request: Request): Promise<Response> {
  const ref = new URL(request.url).searchParams.get("ref");
  const lines = [
    "EXFCT Substrate Briefing Dossier",
    "WATERMARK: SECURE REVIEW COPY",
    ref ? `Released to: ${ref}` : "Released via secure briefing route",
    "",
    "EXFCT is the cryptographic evidence substrate for enterprise AI compliance.",
    "This dossier summarizes active enforcement, VLT retention posture, and acquisition routing.",
  ];
  const text = lines.map(pdfEscape).join(") Tj\n0 -20 Td\n(");
  const stream = `BT /F1 14 Tf 72 740 Td (${text}) Tj ET`;
  const objects = [
    "1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj",
    "2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj",
    "3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >> endobj",
    "4 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj",
    `5 0 obj << /Length ${stream.length} >> stream\n${stream}\nendstream endobj`,
  ];
  const pdf = `%PDF-1.4\n${objects.join("\n")}\n%%EOF`;

  return new Response(pdf, {
    headers: {
      "content-type": "application/pdf",
      "content-disposition": 'attachment; filename="EXFCT-Substrate-Briefing-Dossier.pdf"',
    },
  });
}
