"use client";

import { useEffect, useState } from "react";

type Item = { id: string; kind: string; title: string; detail: string; status: string; createdAt: string };

/** The org's open action_items. */
export function ActionQueue(): JSX.Element {
  const [items, setItems] = useState<Item[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = () =>
    fetch("/api/portal/action-items", { cache: "no-store" })
      .then((r) => r.json() as Promise<{ items?: Item[]; error?: string }>)
      .then((b) => (b.items ? setItems(b.items) : setError(b.error ?? "unavailable")))
      .catch(() => setError("unavailable"));
  useEffect(() => void load(), []);

  async function close(id: string, status: "DONE" | "DISMISSED") {
    await fetch("/api/portal/action-items", { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ id, status }) });
    await load();
  }

  return (
    <section className="border border-bone/20 p-6">
      <h2 className="text-xs font-medium uppercase tracking-institutional text-bone/60">Action items</h2>
      {error ? <p className="mt-4 text-xs text-bone/60">{error}</p> : null}
      {items && items.length === 0 ? <p className="mt-4 text-sm text-bone/70">Nothing needs you right now.</p> : null}
      <ul className="mt-4 divide-y divide-bone/10">
        {(items ?? []).map((item) => (
          <li key={item.id} className="flex items-start justify-between gap-4 py-4">
            <div>
              <p className="text-sm font-medium uppercase tracking-institutional text-bone">{item.title}</p>
              <p className="mt-1 text-xs text-bone/60">{item.detail}</p>
            </div>
            <div className="flex gap-2">
              <button type="button" onClick={() => void close(item.id, "DONE")} className="border border-bone/30 px-3 py-1 text-[10px] uppercase tracking-institutional hover:border-bone">
                Done
              </button>
              <button type="button" onClick={() => void close(item.id, "DISMISSED")} className="px-3 py-1 text-[10px] uppercase tracking-institutional text-bone/50 hover:text-bone">
                Dismiss
              </button>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
