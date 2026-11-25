"use client";

import { useState } from "react";

type Claim = { text: string; citation: { artifactId: string; title: string; href: string } };
type Reply = {
  claims: Claim[];
  fallback: string | null;
  card: { title: string; href: string } | null;
  escalated: boolean;
  humanRequested: boolean;
  tools: string[];
};
type Turn = { role: "user" | "assistant"; text: string; reply?: Reply };

/** Right-hand inspector / concierge drawer, scoped to the selected engagement. */
/** Scoped server-side to the caller's org and (optionally) an engagement id. */
export function ConciergeDrawer(props: { engagementId?: string }): JSX.Element {
  const [open, setOpen] = useState(false);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);

  async function ask(): Promise<void> {
    const message = draft.trim();
    if (!message) return;
    setBusy(true);
    setDraft("");
    const history = turns.map((t) => ({ role: t.role, text: t.text }));
    setTurns((t) => [...t, { role: "user", text: message }]);
    const res = await fetch(`/api/portal/concierge${props.engagementId ? `?e=${encodeURIComponent(props.engagementId)}` : ""}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ message, history }),
    }).catch(() => null);
    const reply = res?.ok ? ((await res.json()) as Reply) : null;
    setTurns((t) => [
      ...t,
      reply
        ? { role: "assistant", text: reply.claims.map((c) => c.text).join(" ") || reply.fallback || "", reply }
        : { role: "assistant", text: "The concierge is unavailable. Try again." },
    ]);
    setBusy(false);
  }

  return (
    <aside className={`fixed right-0 top-0 z-30 flex h-screen flex-col border-l border-bone/20 bg-obsidian text-bone transition-all ${open ? "w-[360px]" : "w-12"}`}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="h-12 w-full text-xs font-extralight uppercase tracking-institutional"
      >
        {open ? "Close" : "Ask"}
      </button>
      {open ? (
        <>
          <div className="flex-1 space-y-4 overflow-y-auto px-5 pb-4" aria-live="polite">
            <p className="text-xs font-extralight uppercase tracking-institutional opacity-60">Concierge</p>
            {turns.map((t, i) => (
              <div key={i} className={t.role === "user" ? "text-right text-sm font-normal" : "text-sm font-light"}>
                {t.reply ? (
                  <>
                    {t.reply.claims.map((c, j) => (
                      <p key={j} className="mb-2">
                        {c.text}{" "}
                        <a href={c.citation.href} className="ml-1 inline-block border border-accent-gold px-1 text-[10px] uppercase tracking-institutional text-accent-gold">
                          {c.citation.title}
                        </a>
                      </p>
                    ))}
                    {t.reply.fallback ? <p className="opacity-70">{t.reply.fallback}</p> : null}
                    {t.reply.card ? (
                      <a href={t.reply.card.href} className="mt-2 block border border-bone/20 p-3 text-xs uppercase tracking-institutional">
                        {t.reply.card.title} →
                      </a>
                    ) : null}
                    {t.reply.humanRequested ? (
                      <p className="mt-2 text-xs opacity-70">
                        {t.reply.escalated ? "A person from our team has this conversation and will reply by email." : "Write to ops@fynygryfgroup.com and a person will reply."}
                      </p>
                    ) : null}
                  </>
                ) : (
                  t.text
                )}
              </div>
            ))}
          </div>
          <form
            className="border-t border-bone/20 p-4"
            onSubmit={(e) => {
              e.preventDefault();
              void ask();
            }}
          >
            <input
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="Ask about this engagement"
              aria-label="Ask the concierge"
              className="w-full border border-bone/20 bg-transparent px-3 py-2 text-sm font-light"
              disabled={busy}
            />
          </form>
        </>
      ) : null}
    </aside>
  );
}
