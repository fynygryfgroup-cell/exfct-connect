import { NextResponse } from "next/server";
import { canSeeBilling, searchKnowledge } from "@/lib/concierge/knowledge";
import { composeReply, needsHuman } from "@/lib/concierge/answer";
import { listEngagements } from "@/lib/portal-store";
import { NO_STORE, portalMember } from "@/lib/portal-auth";

export const runtime = "edge";

type Turn = { role: "user" | "assistant"; text: string };

async function escalate(body: Record<string, unknown>): Promise<boolean> {
  const url = process.env.CONCIERGE_ESCALATION_WEBHOOK_URL?.trim();
  if (!url) return false;
  const headers: Record<string, string> = { "content-type": "application/json" };
  const secret = process.env.CONCIERGE_ESCALATION_WEBHOOK_SECRET?.trim();
  if (secret) headers["x-escalation-secret"] = secret;
  const res = await fetch(url, { method: "POST", headers, body: JSON.stringify(body) }).catch(() => null);
  return Boolean(res?.ok);
}

/** Engagement-scoped concierge. Read-only: it never changes the engagement. */
export async function POST(request: Request): Promise<Response> {
  const auth = await portalMember();
  if ("response" in auth) return auth.response;
  const { clientOrg, role, email } = auth.member;
  const body = (await request.json().catch(() => null)) as { message?: unknown; history?: unknown } | null;
  const message = typeof body?.message === "string" ? body.message.trim().slice(0, 1000) : "";
  if (!message) return NextResponse.json({ error: "validation_failed" }, { status: 400, headers: NO_STORE });

  const wanted = new URL(request.url).searchParams.get("e");
  const engagements = await listEngagements(clientOrg.id);
  const engagement = engagements.find((e) => e.id === wanted) ?? engagements[0];
  if (!engagement) return NextResponse.json({ error: "no_engagement" }, { status: 404, headers: NO_STORE });

  const history = (Array.isArray(body?.history) ? (body.history as Turn[]) : []).slice(-20).filter((t) => typeof t?.text === "string");
  const human = needsHuman(message, history.filter((t) => t.role === "user").map((t) => t.text));
  const escalated = human
    ? await escalate({
        kind: "concierge_escalation",
        route: { notify: "ops@fynygryfgroup.com", queue: "CENTRALE-ATTACHE" },
        engagement: { id: engagement.id, org: clientOrg.name },
        requester: { email, role },
        transcript: [...history, { role: "user", text: message }],
        at: new Date().toISOString(),
      })
    : false;
  const artifacts = await searchKnowledge({ clientOrgId: clientOrg.id, engagementId: engagement.id }, role, message);
  return NextResponse.json(
    { ...composeReply(message, artifacts, escalated), humanRequested: human, tools: canSeeBilling(role) ? ["documents", "meters", "invoices"] : ["documents", "meters"] },
    { headers: NO_STORE },
  );
}
