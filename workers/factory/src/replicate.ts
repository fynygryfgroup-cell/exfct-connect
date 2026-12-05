/**
 * Off-account replication of sealed records. After the factory has stored a batch
 * in the client's VLT and tenant D1 (the primary), it hands the same records to the
 * rtfct-replication Worker (CIVITAS LLC account), which mirrors each one to the
 * backup R2 account and B2 and logs every attempt in rtfct-core `replication_status`.
 * This never blocks or undoes the primary copy: a failed hand-off is itself written
 * to `replication_status` so the replication gap check reports it.
 */
import type { Plane, Sealed } from "./factory";

export type ReplicationConfig = { url: string; token: string; coreDbId: string };

export type ReplicationPayload = {
  record_id: string;
  customer_id: string;
  vault_anchor: string;
  epoch_timestamp: number;
  artifact_type: string;
  data: Record<string, unknown>;
};

export const REPLICATION_CHUNK = 50;

export function payload(tenant: string, bucket: string, s: Sealed): ReplicationPayload {
  let body: unknown = s.row.body;
  try {
    body = JSON.parse(s.row.body);
  } catch {
    /* keep the raw string */
  }
  return {
    record_id: s.row.id,
    customer_id: tenant,
    vault_anchor: `${bucket}/${s.key}`,
    epoch_timestamp: Math.floor(Date.parse(s.row.ts) / 1000) || 0,
    artifact_type: s.row.kind,
    data: { seq: s.row.seq, sha256: s.sha256, body },
  };
}

function failureId(): string {
  const b = new Uint8Array(16);
  crypto.getRandomValues(b);
  return `repl-fail-${Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("")}`;
}

/** POSTs every sealed record in chunks; records any chunk that did not reach the Worker. */
export async function replicate(
  cfg: ReplicationConfig,
  plane: Plane,
  tenant: string,
  bucket: string,
  sealed: Sealed[],
  fetcher: typeof fetch = fetch,
): Promise<{ sent: number; failed: number }> {
  let sent = 0;
  let failed = 0;
  for (let i = 0; i < sealed.length; i += REPLICATION_CHUNK) {
    const chunk = sealed.slice(i, i + REPLICATION_CHUNK).map((s) => payload(tenant, bucket, s));
    let error: string | null = null;
    try {
      const res = await fetcher(`${cfg.url.replace(/\/$/, "")}/batch`, {
        method: "POST",
        headers: { authorization: `Bearer ${cfg.token}`, "content-type": "application/json" },
        body: JSON.stringify({ records: chunk }),
      });
      // 207 = the Worker ran and logged per-record results itself
      if (!res.ok && res.status !== 207) error = `replication_post_failed:${res.status}`;
    } catch (e) {
      error = `replication_post_failed:${e instanceof Error ? e.message : String(e)}`.slice(0, 500);
    }
    if (!error) {
      sent += chunk.length;
      continue;
    }
    failed += chunk.length;
    const now = Math.floor(Date.now() / 1000);
    const cols = 5;
    for (let j = 0; j < chunk.length; j += Math.floor(100 / cols)) {
      const part = chunk.slice(j, j + Math.floor(100 / cols));
      await plane.query(
        cfg.coreDbId,
        "INSERT INTO replication_status (replication_id, record_id, customer_id, mirror_cf_alpha, mirror_b2_offsite, error_message, replicated_at) VALUES " +
          part.map(() => `(?, ?, ?, 0, 0, ?, ${now})`).join(", "),
        part.flatMap((r) => [failureId(), r.record_id, r.customer_id, error]),
      );
    }
  }
  return { sent, failed };
}
