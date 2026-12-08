import { prisma } from "@/lib/prisma";

export const BRIEFING_FROM = "EXFCT Briefings <briefings@rtfct.net>";
export const BRIEFING_PATH = "/api/briefing/pdf";

export async function ensureBriefingTables(): Promise<void> {
  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS briefing_leads (
      id TEXT NOT NULL PRIMARY KEY,
      requester_email TEXT NOT NULL,
      colleague_email TEXT,
      message TEXT,
      source_path TEXT,
      kind TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    )
  `);
}

export async function recordBriefingLead(input: {
  requesterEmail: string;
  colleagueEmail?: string | null;
  message?: string | null;
  sourcePath?: string | null;
  kind: "download" | "stakeholder_forward";
}): Promise<void> {
  await ensureBriefingTables();
  await prisma.$executeRaw`
    INSERT INTO briefing_leads (id, requester_email, colleague_email, message, source_path, kind)
    VALUES (
      ${crypto.randomUUID()},
      ${input.requesterEmail},
      ${input.colleagueEmail ?? null},
      ${input.message ?? null},
      ${input.sourcePath ?? null},
      ${input.kind}
    )
  `;
}

export function isEmail(value: unknown): value is string {
  return typeof value === "string" && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
}

/** Parses colleagueEmails array/string plus legacy colleagueEmail into deduped valid addresses. */
export function normalizeBriefingRecipients(body: {
  colleagueEmail?: unknown;
  colleagueEmails?: unknown;
}): string[] | null {
  const chunks: string[] = [];
  if (Array.isArray(body.colleagueEmails)) {
    for (const entry of body.colleagueEmails) {
      if (typeof entry === "string") chunks.push(...entry.split(/[,;\n]+/));
    }
  } else if (typeof body.colleagueEmails === "string") {
    chunks.push(...body.colleagueEmails.split(/[,;\n]+/));
  }
  if (typeof body.colleagueEmail === "string") {
    chunks.push(...body.colleagueEmail.split(/[,;\n]+/));
  }
  const normalized = [...new Set(chunks.map((s) => s.trim().toLowerCase()).filter(Boolean))];
  const valid = normalized.filter(isEmail);
  return valid.length ? valid : null;
}

export function briefingPdfUrl(request: Request, requesterEmail?: string): string {
  const baseUrl = process.env.RTFCT_WEB_CLIENT_BASE_URL?.trim() || new URL(request.url).origin;
  const url = new URL(BRIEFING_PATH, baseUrl);
  if (requesterEmail) url.searchParams.set("ref", requesterEmail);
  return url.toString();
}
