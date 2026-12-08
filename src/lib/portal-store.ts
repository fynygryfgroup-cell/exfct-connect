/**
 * Universal portal control plane (migration 0011): client orgs, memberships,
 * engagements, executed agreements and the action-item queue. Writes are keyed
 * deterministically on the deal so repeated onboarding passes never duplicate.
 */
import { prisma } from "@/lib/prisma";
import { EXFCT_STOREFRONT } from "@/lib/storefront";

export const OPERATING_ENTITY_ID = EXFCT_STOREFRONT.entity.id;

export type MembershipRole = "OWNER" | "DECISION_MAKER" | "ADMIN" | "MEMBER" | "VIEWER";
export const HOLD_ROLES: readonly MembershipRole[] = ["OWNER", "DECISION_MAKER"];

export type EngagementStatus = "PENDING" | "ACTIVE" | "LITIGATION_HOLD" | "SUSPENDED" | "TERMINATED";
export type ActionStatus = "OPEN" | "DONE" | "DISMISSED";

export type ClientOrg = {
  id: string;
  name: string;
  domain: string;
  interceptorTenantId: string | null;
  brandManifestJson: string;
};
export type Engagement = {
  id: string;
  clientOrgId: string;
  dealId: string | null;
  product: string;
  planCode: string;
  status: EngagementStatus;
  holdSetBy: string | null;
  holdSetAt: string | null;
  holdReason: string | null;
  updatedAt: string;
};
export type ExecutedAgreement = {
  id: string;
  dealId: string;
  engagementId: string | null;
  instrument: string;
  schedules: string[];
  pricingScheduleVersion: string;
  libresignEnvelopeId: string;
  r2Key: string;
  sha256: string;
  byteSize: number;
  signerName: string;
  signerEmail: string;
  executedAt: string;
};
export type ActionItem = {
  id: string;
  kind: string;
  title: string;
  detail: string;
  status: ActionStatus;
  assigneeRole: string | null;
  dealId: string | null;
  dueAt: string | null;
  createdAt: string;
};

const orgIdFor = (domain: string) => `org-${domain}`;
const engagementIdFor = (dealId: string) => `eng-${dealId}`;

/** Org, engagement and (for the org's first signer only) OWNER membership for a signed deal. Idempotent. */
export async function ensureEngagementForDeal(input: {
  dealId: string;
  company: string;
  domain: string;
  signerEmail: string;
  planCode: string;
}): Promise<{ clientOrgId: string; engagementId: string }> {
  const clientOrgId = orgIdFor(input.domain);
  const engagementId = engagementIdFor(input.dealId);
  await prisma.$executeRaw`
    INSERT OR IGNORE INTO client_orgs (id, operating_entity_id, name, domain)
    VALUES (${clientOrgId}, ${OPERATING_ENTITY_ID}, ${input.company}, ${input.domain})
  `;
  // Only the org's first signer becomes OWNER here; later signers join after an existing OWNER approves them in the client portal.
  await prisma.$executeRaw`
    INSERT OR IGNORE INTO org_memberships (id, client_org_id, email, role)
    SELECT ${`mem-${clientOrgId}-${input.signerEmail.toLowerCase()}`}, ${clientOrgId}, ${input.signerEmail.toLowerCase()}, 'OWNER'
    WHERE NOT EXISTS (SELECT 1 FROM org_memberships WHERE client_org_id = ${clientOrgId})
  `;
  await prisma.$executeRaw`
    INSERT OR IGNORE INTO engagements (id, client_org_id, operating_entity_id, deal_id, product, plan_code)
    VALUES (${engagementId}, ${clientOrgId}, ${OPERATING_ENTITY_ID}, ${input.dealId}, ${EXFCT_STOREFRONT.product}, ${input.planCode})
  `;
  return { clientOrgId, engagementId };
}

export async function insertExecutedAgreement(input: {
  dealId: string;
  engagementId: string;
  clientOrgId: string;
  instrument: string;
  schedules: readonly string[];
  pricingScheduleVersion: string;
  libresignEnvelopeId: string;
  libresignFileId: number | null;
  r2Key: string;
  sha256: string;
  byteSize: number;
  signerName: string;
  signerEmail: string;
  executedAt: string;
}): Promise<void> {
  await prisma.$executeRaw`
    INSERT OR IGNORE INTO executed_agreements (
      id, engagement_id, client_org_id, deal_id, instrument, schedules_json, pricing_schedule_version,
      libresign_envelope_id, libresign_file_id, r2_key, sha256, byte_size, signer_name, signer_email, executed_at
    ) VALUES (
      ${`agr-${input.dealId}`}, ${input.engagementId}, ${input.clientOrgId}, ${input.dealId}, ${input.instrument},
      ${JSON.stringify(input.schedules)}, ${input.pricingScheduleVersion}, ${input.libresignEnvelopeId},
      ${input.libresignFileId}, ${input.r2Key}, ${input.sha256}, ${input.byteSize},
      ${input.signerName}, ${input.signerEmail}, ${input.executedAt}
    )
  `;
}

/** One open item per (deal, kind); re-raising an existing item is a no-op. */
export async function raiseActionItem(input: {
  clientOrgId: string;
  engagementId?: string | null;
  dealId?: string | null;
  kind: string;
  title: string;
  detail?: string;
  assigneeRole?: MembershipRole | null;
}): Promise<void> {
  await prisma.$executeRaw`
    INSERT OR IGNORE INTO action_items (id, client_org_id, engagement_id, deal_id, kind, title, detail, assignee_role)
    VALUES (${`act-${crypto.randomUUID()}`}, ${input.clientOrgId}, ${input.engagementId ?? null}, ${input.dealId ?? null},
            ${input.kind}, ${input.title}, ${input.detail ?? ""}, ${input.assigneeRole ?? null})
  `;
}

export async function closeActionItemsForDeal(dealId: string, kind: string): Promise<void> {
  await prisma.$executeRaw`
    UPDATE action_items SET status = 'DONE', completed_by = 'system', completed_at = datetime('now')
    WHERE deal_id = ${dealId} AND kind = ${kind} AND status = 'OPEN'
  `;
}

export async function activateEngagement(dealId: string): Promise<void> {
  await prisma.$executeRaw`
    UPDATE engagements SET status = 'ACTIVE', started_at = COALESCE(started_at, datetime('now')), updated_at = datetime('now')
    WHERE deal_id = ${dealId} AND status = 'PENDING'
  `;
}

export async function setClientOrgTenant(clientOrgId: string, tenantId: string): Promise<void> {
  await prisma.$executeRaw`
    UPDATE client_orgs SET interceptor_tenant_id = ${tenantId}, updated_at = datetime('now') WHERE id = ${clientOrgId}
  `;
}

// ---- portal reads (scoped to the caller's membership) ----

export type PortalMember = { clientOrg: ClientOrg; role: MembershipRole; email: string };

/** The caller's org membership, by verified account email. */
export async function membershipForEmail(email: string): Promise<PortalMember | null> {
  const rows = await prisma.$queryRaw<
    { id: string; name: string; domain: string; interceptor_tenant_id: string | null; brand_manifest_json: string; role: string }[]
  >`
    SELECT o.id, o.name, o.domain, o.interceptor_tenant_id, o.brand_manifest_json, m.role
    FROM org_memberships m JOIN client_orgs o ON o.id = m.client_org_id
    WHERE m.email = ${email.toLowerCase()}
    ORDER BY m.created_at ASC LIMIT 1
  `;
  const r = rows[0];
  if (!r) return null;
  return {
    email: email.toLowerCase(),
    role: r.role as MembershipRole,
    clientOrg: {
      id: r.id,
      name: r.name,
      domain: r.domain,
      interceptorTenantId: r.interceptor_tenant_id,
      brandManifestJson: r.brand_manifest_json,
    },
  };
}

export async function listActionItems(clientOrgId: string, status: ActionStatus | "ALL" = "OPEN"): Promise<ActionItem[]> {
  const rows = await prisma.$queryRaw<Record<string, string | null>[]>`
    SELECT id, kind, title, detail, status, assignee_role, deal_id, due_at, created_at FROM action_items
    WHERE client_org_id = ${clientOrgId} AND (${status} = 'ALL' OR status = ${status})
    ORDER BY created_at DESC LIMIT 200
  `;
  return rows.map((r) => ({
    id: String(r.id),
    kind: String(r.kind),
    title: String(r.title),
    detail: String(r.detail ?? ""),
    status: r.status as ActionStatus,
    assigneeRole: r.assignee_role ?? null,
    dealId: r.deal_id ?? null,
    dueAt: r.due_at ?? null,
    createdAt: String(r.created_at),
  }));
}

export async function setActionItemStatus(clientOrgId: string, id: string, status: ActionStatus, by: string): Promise<boolean> {
  const changed = await prisma.$executeRaw`
    UPDATE action_items SET status = ${status}, completed_by = ${status === "OPEN" ? null : by},
      completed_at = ${status === "OPEN" ? null : new Date().toISOString()}
    WHERE id = ${id} AND client_org_id = ${clientOrgId}
  `;
  return Number(changed) > 0;
}

function toEngagement(r: Record<string, string | null>): Engagement {
  return {
    id: String(r.id),
    clientOrgId: String(r.client_org_id),
    dealId: r.deal_id ?? null,
    product: String(r.product),
    planCode: String(r.plan_code),
    status: r.status as EngagementStatus,
    holdSetBy: r.hold_set_by ?? null,
    holdSetAt: r.hold_set_at ?? null,
    holdReason: r.hold_reason ?? null,
    updatedAt: String(r.updated_at),
  };
}

export async function listEngagements(clientOrgId: string): Promise<Engagement[]> {
  const rows = await prisma.$queryRaw<Record<string, string | null>[]>`
    SELECT * FROM engagements WHERE client_org_id = ${clientOrgId} ORDER BY created_at DESC
  `;
  return rows.map(toEngagement);
}

/**
 * Places or lifts a litigation hold. Only OWNER/DECISION_MAKER may call (checked
 * by the route); lifting restores the status the hold replaced.
 */
export async function setLitigationHold(
  clientOrgId: string,
  engagementId: string,
  hold: boolean,
  by: string,
  reason: string,
): Promise<Engagement | null> {
  if (hold) {
    await prisma.$executeRaw`
      UPDATE engagements SET hold_previous_status = status, status = 'LITIGATION_HOLD', hold_set_by = ${by},
        hold_set_at = datetime('now'), hold_reason = ${reason.slice(0, 500)}, updated_at = datetime('now')
      WHERE id = ${engagementId} AND client_org_id = ${clientOrgId} AND status IN ('PENDING', 'ACTIVE', 'SUSPENDED')
    `;
  } else {
    await prisma.$executeRaw`
      UPDATE engagements SET status = COALESCE(hold_previous_status, 'ACTIVE'), hold_previous_status = NULL,
        hold_set_by = ${by}, hold_set_at = datetime('now'), hold_reason = ${reason.slice(0, 500)}, updated_at = datetime('now')
      WHERE id = ${engagementId} AND client_org_id = ${clientOrgId} AND status = 'LITIGATION_HOLD'
    `;
  }
  const rows = await prisma.$queryRaw<Record<string, string | null>[]>`
    SELECT * FROM engagements WHERE id = ${engagementId} AND client_org_id = ${clientOrgId} LIMIT 1
  `;
  return rows[0] ? toEngagement(rows[0]) : null;
}

function toAgreement(r: Record<string, string | number | null>): ExecutedAgreement {
  let schedules: string[] = [];
  try {
    schedules = JSON.parse(String(r.schedules_json ?? "[]"));
  } catch {
    /* keep empty */
  }
  return {
    id: String(r.id),
    dealId: String(r.deal_id),
    engagementId: (r.engagement_id as string | null) ?? null,
    instrument: String(r.instrument),
    schedules,
    pricingScheduleVersion: String(r.pricing_schedule_version),
    libresignEnvelopeId: String(r.libresign_envelope_id),
    r2Key: String(r.r2_key),
    sha256: String(r.sha256),
    byteSize: Number(r.byte_size),
    signerName: String(r.signer_name),
    signerEmail: String(r.signer_email),
    executedAt: String(r.executed_at),
  };
}

export async function listExecutedAgreements(clientOrgId: string): Promise<ExecutedAgreement[]> {
  const rows = await prisma.$queryRaw<Record<string, string | number | null>[]>`
    SELECT * FROM executed_agreements WHERE client_org_id = ${clientOrgId} ORDER BY executed_at DESC
  `;
  return rows.map(toAgreement);
}

export async function executedAgreementForDeal(dealId: string): Promise<ExecutedAgreement | null> {
  const rows = await prisma.$queryRaw<Record<string, string | number | null>[]>`
    SELECT * FROM executed_agreements WHERE deal_id = ${dealId} LIMIT 1
  `;
  return rows[0] ? toAgreement(rows[0]) : null;
}

export type ClientExport = {
  id: string;
  reportType: string;
  periodFrom: string;
  periodTo: string;
  status: "READY" | "FAILED";
  error: string | null;
  r2Key: string | null;
  sha256: string | null;
  byteSize: number | null;
  recordCount: number | null;
  truncated: boolean;
  requestedBy: string;
  createdAt: string;
};

/** Roles that may generate Schedule E exports; every member may download them. */
export const EXPORT_ROLES: readonly MembershipRole[] = ["OWNER", "DECISION_MAKER", "ADMIN"];

export async function insertClientExport(input: {
  clientOrgId: string;
  reportType: string;
  periodFrom: string;
  periodTo: string;
  requestedBy: string;
  ready?: { r2Key: string; sha256: string; byteSize: number; recordCount: number; truncated: boolean };
  error?: string;
}): Promise<string> {
  const id = `exp-${crypto.randomUUID()}`;
  const r = input.ready;
  await prisma.$executeRaw`
    INSERT INTO client_exports (
      id, client_org_id, report_type, period_from, period_to, status, error,
      r2_key, sha256, byte_size, record_count, truncated, requested_by
    ) VALUES (
      ${id}, ${input.clientOrgId}, ${input.reportType}, ${input.periodFrom}, ${input.periodTo},
      ${r ? "READY" : "FAILED"}, ${r ? null : (input.error ?? "unknown_error")},
      ${r?.r2Key ?? null}, ${r?.sha256 ?? null}, ${r?.byteSize ?? null}, ${r?.recordCount ?? null},
      ${r?.truncated ? 1 : 0}, ${input.requestedBy}
    )
  `;
  return id;
}

export async function listClientExports(clientOrgId: string): Promise<ClientExport[]> {
  const rows = await prisma.$queryRaw<Record<string, string | number | null>[]>`
    SELECT * FROM client_exports WHERE client_org_id = ${clientOrgId} ORDER BY created_at DESC, id DESC LIMIT 100
  `;
  return rows.map((r) => ({
    id: String(r.id),
    reportType: String(r.report_type),
    periodFrom: String(r.period_from),
    periodTo: String(r.period_to),
    status: r.status === "READY" ? "READY" : "FAILED",
    error: r.error === null ? null : String(r.error),
    r2Key: r.r2_key === null ? null : String(r.r2_key),
    sha256: r.sha256 === null ? null : String(r.sha256),
    byteSize: r.byte_size === null ? null : Number(r.byte_size),
    recordCount: r.record_count === null ? null : Number(r.record_count),
    truncated: Number(r.truncated) === 1,
    requestedBy: String(r.requested_by),
    createdAt: String(r.created_at),
  }));
}
