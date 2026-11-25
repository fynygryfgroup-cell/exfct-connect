/**
 * Concierge policy, kept pure so it is unit-tested: scoped answers built only
 * from retrieved artifacts (each claim carries a citation), scope-change
 * requests turned into a deep-link card to /portal/addons (never a mutation),
 * and frustration / repeat detection that escalates to a human.
 */
import type { KnowledgeArtifact } from "@/lib/concierge/knowledge";

export interface Citation {
  artifactId: string;
  title: string;
  href: string;
}

export interface ConciergeClaim {
  text: string;
  citation: Citation;
}

export interface ConciergeReply {
  claims: ConciergeClaim[];
  /** Shown when nothing in scope answers the question; carries no claims. */
  fallback: string | null;
  card: { kind: "addons"; title: string; href: string } | null;
  escalated: boolean;
}

const SCOPE_CHANGE = /\b(upgrade|downgrade|add|enable|buy|purchase|remove|cancel|increase|extend|switch (?:to|plan)|tribunal|forensic|dedicated|retention extension|annual bucket)\b/i;
const FRUSTRATION = /(not helpful|useless|human|real person|agent please|speak to|talk to (?:someone|a person)|frustrat|this is ridiculous|!!+|\?\?+)/i;

export function wantsScopeChange(message: string): boolean {
  return SCOPE_CHANGE.test(message);
}

const normalize = (s: string) => s.toLowerCase().replace(/[^a-z0-9 ]+/g, "").replace(/\s+/g, " ").trim();

/** Frustration words, or the same question asked again within the last three turns. */
export function needsHuman(message: string, previousUserMessages: readonly string[]): boolean {
  if (FRUSTRATION.test(message)) return true;
  const m = normalize(message);
  return m.length > 0 && previousUserMessages.slice(-3).some((p) => normalize(p) === m);
}

/** Every sentence of every artifact used becomes a claim citing that artifact. */
export function composeReply(message: string, artifacts: readonly KnowledgeArtifact[], escalated: boolean): ConciergeReply {
  const claims: ConciergeClaim[] = artifacts.flatMap((a) =>
    a.body
      .split(/(?<=\.)\s+/)
      .filter((s) => s.trim().length > 0)
      .map((text) => ({ text, citation: { artifactId: a.id, title: a.title, href: a.sourceRoute } })),
  );
  const card = wantsScopeChange(message)
    ? { kind: "addons" as const, title: "Changes to your scope are signed as a rider", href: "/portal/addons" }
    : null;
  return {
    claims,
    fallback: claims.length === 0 ? "Nothing in this engagement's documents answers that. Ask about your agreement, retention, meters or your first Record." : null,
    card,
    escalated,
  };
}
