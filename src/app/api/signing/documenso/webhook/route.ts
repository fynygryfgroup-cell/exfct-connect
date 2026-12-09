import { NextResponse } from "next/server";
import { verifyDocumensoSecret } from "@/lib/documenso";
import { advance } from "@/lib/onboarding-advance";
import { getDeal } from "@/lib/onboarding-store";

export const runtime = "edge";

const ADVANCING_EVENTS = new Set(["DOCUMENT_COMPLETED", "DOCUMENT_SIGNED", "DOCUMENT_RECIPIENT_COMPLETED"]);

/**
 * Documenso calls this when the packet is signed, so a deal is sealed and
 * invoiced even if the signer closes the tab before Connect's poll sees it.
 * advance() is guarded on the deal's state in SQL, so repeats are harmless.
 */
export async function POST(request: Request): Promise<Response> {
  if (!verifyDocumensoSecret(request.headers.get("x-documenso-secret"), process.env.DOCUMENSO_WEBHOOK_SECRET?.trim())) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const body = (await request.json().catch(() => null)) as {
    event?: string;
    payload?: { externalId?: string | null };
  } | null;
  const dealId = body?.payload?.externalId?.trim() ?? "";
  if (!body?.event || !ADVANCING_EVENTS.has(body.event) || !/^[0-9a-f-]{36}$/.test(dealId)) {
    return NextResponse.json({ ok: true, ignored: true });
  }
  const deal = await getDeal(dealId);
  if (!deal || deal.signingProvider !== "documenso" || deal.state !== "schedules_assembled") {
    return NextResponse.json({ ok: true, ignored: true });
  }
  await advance(deal);
  const current = await getDeal(dealId);
  return NextResponse.json({ ok: true, state: current?.state ?? deal.state });
}
