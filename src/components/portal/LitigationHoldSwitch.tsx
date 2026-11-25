"use client";

import { useState } from "react";

type Engagement = { id: string; status: string; holdReason: string | null; holdSetBy: string | null };

/** Places / lifts a litigation hold. Rendered enabled only for OWNER and DECISION_MAKER; the API enforces the same. */
export function LitigationHoldSwitch(props: { engagement: Engagement; role: string }): JSX.Element {
  const [engagement, setEngagement] = useState(props.engagement);
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const allowed = props.role === "OWNER" || props.role === "DECISION_MAKER";
  const held = engagement.status === "LITIGATION_HOLD";

  async function toggle() {
    setError(null);
    const res = await fetch("/api/portal/engagements", {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ engagementId: engagement.id, hold: !held, reason }),
    });
    const body = (await res.json().catch(() => ({}))) as { engagement?: Engagement; error?: string };
    if (body.engagement) {
      setEngagement(body.engagement);
      setReason("");
    } else setError(body.error ?? "failed");
  }

  return (
    <section className="border border-bone/20 p-6">
      <div className="flex items-center justify-between">
        <h2 className="text-xs font-medium uppercase tracking-institutional text-bone/60">Litigation hold</h2>
        <span className={`px-2 py-1 text-[10px] uppercase tracking-institutional ${held ? "bg-accent-gold text-obsidian" : "border border-bone/30 text-bone/60"}`}>
          {engagement.status}
        </span>
      </div>
      {held && engagement.holdReason ? <p className="mt-3 text-xs text-bone/60">{engagement.holdReason} — {engagement.holdSetBy}</p> : null}
      {allowed ? (
        <div className="mt-4 flex flex-col gap-3">
          <input
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder={held ? "Reason for lifting" : "Matter / reason for hold"}
            className="border border-bone/30 bg-transparent px-3 py-2 text-sm text-bone"
          />
          <button
            type="button"
            disabled={!reason.trim()}
            onClick={() => void toggle()}
            className="self-start border border-bone/30 px-4 py-2 text-xs uppercase tracking-institutional hover:border-bone disabled:opacity-40"
          >
            {held ? "Lift hold" : "Place hold"}
          </button>
          {error ? <p className="text-xs text-bone/60">{error}</p> : null}
        </div>
      ) : (
        <p className="mt-4 text-xs text-bone/50">Only an OWNER or DECISION MAKER can change a hold.</p>
      )}
    </section>
  );
}
