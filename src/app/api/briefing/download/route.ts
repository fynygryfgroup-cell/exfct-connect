import { NextResponse } from "next/server";
import { briefingPdfUrl, isEmail, recordBriefingLead } from "@/lib/briefing";

export const runtime = "edge";

type DownloadBody = {
  email?: unknown;
  sourcePath?: unknown;
};

export async function POST(request: Request): Promise<Response> {
  let body: DownloadBody;
  try {
    body = (await request.json()) as DownloadBody;
  } catch {
    return NextResponse.json({ error: "invalid_json" }, { status: 400 });
  }

  if (!isEmail(body.email)) {
    return NextResponse.json({ error: "valid_email_required" }, { status: 400 });
  }

  const requesterEmail = body.email.trim().toLowerCase();
  await recordBriefingLead({
    requesterEmail,
    sourcePath: typeof body.sourcePath === "string" ? body.sourcePath : null,
    kind: "download",
  });

  return NextResponse.json({
    ok: true,
    download_url: briefingPdfUrl(request, requesterEmail),
  });
}
