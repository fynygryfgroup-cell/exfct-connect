/**
 * Engagement-scoped knowledge for the concierge. Every query is pre-filtered
 * in SQL by client_org_id, engagement_id and visibility = 'CLIENT_VISIBLE'
 * before ranking; billing artifacts are dropped unless the role may see billing.
 */
import { prisma } from "@/lib/prisma";
import type { MembershipRole } from "@/lib/portal-store";

export interface KnowledgeArtifact {
  id: string;
  kind: string;
  title: string;
  sourceRoute: string;
  body: string;
  billing: boolean;
}

/** BILLING_ONLY is not a role in this schema yet; OWNER and ADMIN hold billing. */
export const canSeeBilling = (role: MembershipRole) => role === "OWNER" || role === "ADMIN";

async function put(scope: { clientOrgId: string; engagementId: string }, key: string, a: Omit<KnowledgeArtifact, "id">): Promise<void> {
  const id = `${scope.engagementId}:${key}`;
  await prisma.$executeRaw`
    INSERT INTO knowledge_artifacts (id, client_org_id, engagement_id, visibility, kind, title, source_route, body, billing)
    VALUES (${id}, ${scope.clientOrgId}, ${scope.engagementId}, 'CLIENT_VISIBLE', ${a.kind}, ${a.title}, ${a.sourceRoute}, ${a.body}, ${a.billing ? 1 : 0})
    ON CONFLICT(id) DO UPDATE SET body = excluded.body, title = excluded.title`;
}

/** Facts the buyer already agreed to, each pointing at the portal page that shows its source. */
export async function seedEngagementKnowledge(input: {
  clientOrgId: string;
  engagementId: string;
  dealId: string;
  planCode: string;
  interval: string;
  schedules: readonly string[];
  retentionDays: number;
}): Promise<void> {
  const scope = { clientOrgId: input.clientOrgId, engagementId: input.engagementId };
  await put(scope, "agreement", {
    kind: "AGREEMENT",
    title: "Executed agreement",
    sourceRoute: "/portal/vault",
    body: `The executed agreement for order ${input.dealId} attaches ${input.schedules.join(", ") || "MSA 2.6"} under Pricing Schedule Version 2026.1.`,
    billing: false,
  });
  await put(scope, "retention", {
    kind: "SCHEDULE",
    title: "Retention",
    sourceRoute: "/portal/vault",
    body: `Records are held in a write-once vault for ${input.retentionDays} days and cannot be altered or deleted during retention. OWNER and DECISION_MAKER users can place a Litigation Hold.`,
    billing: false,
  });
  await put(scope, "metering", {
    kind: "SCHEDULE",
    title: "Metering and suspension",
    sourceRoute: "/portal/meters",
    body: "Two meters apply: record requests and token ingestion. A warning is raised at 80 percent of an included amount. Usage at or above 150 percent for 30 days may lead to suspension, which only queues new requests and never deletes a Record.",
    billing: false,
  });
  await put(scope, "plan", {
    kind: "ORDER",
    title: "Order summary",
    sourceRoute: "/portal/meters",
    body: `Plan code ${input.planCode}, billed ${input.interval}. Fees are those stated for this plan code in Pricing Schedule Version 2026.1.`,
    billing: true,
  });
  await put(scope, "first-call", {
    kind: "GUIDE",
    title: "First evaluate call",
    sourceRoute: "/portal/slots/rtfct",
    body: "Send POST /v1/rtfct/evaluate with your tenant key as a Bearer token. Each call writes a sealed Record, and the first one completes the first-record check in your queue.",
    billing: false,
  });
}

const terms = (text: string) =>
  text
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((t) => t.length > 2);

export async function searchKnowledge(
  scope: { clientOrgId: string; engagementId: string },
  role: MembershipRole,
  query: string,
  limit = 3,
): Promise<KnowledgeArtifact[]> {
  const rows = await prisma.$queryRaw<{ id: string; kind: string; title: string; source_route: string; body: string; billing: number }[]>`
    SELECT id, kind, title, source_route, body, billing FROM knowledge_artifacts
    WHERE client_org_id = ${scope.clientOrgId} AND engagement_id = ${scope.engagementId} AND visibility = 'CLIENT_VISIBLE'`;
  const q = new Set(terms(query));
  return rows
    .filter((r) => canSeeBilling(role) || Number(r.billing) !== 1)
    .map((r) => ({
      artifact: { id: r.id, kind: r.kind, title: r.title, sourceRoute: r.source_route, body: r.body, billing: Number(r.billing) === 1 },
      score: terms(`${r.title} ${r.body}`).filter((t) => q.has(t)).length,
    }))
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((x) => x.artifact);
}
