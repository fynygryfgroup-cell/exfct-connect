"use client";

import { useCallback, useEffect, useState } from "react";

export type PacketDocument = { id: string; title: string; text: string };

/** The deal's packet documents, split for review. */
export function usePacketDocuments(dealId: string): { documents: PacketDocument[] | null; error: string | null } {
  const [documents, setDocuments] = useState<PacketDocument[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    void (async () => {
      const res = await fetch(`/api/onboarding/deal/${dealId}/documents`, { cache: "no-store" });
      const body = (await res.json().catch(() => ({ error: "bad_response" }))) as { documents?: PacketDocument[]; error?: string };
      if (!live) return;
      if (res.ok && body.documents) setDocuments(body.documents);
      else setError(body.error ?? "unavailable");
    })();
    return () => {
      live = false;
    };
  }, [dealId]);
  return { documents, error };
}

const key = (dealId: string) => `exfct-reviewed-${dealId}`;

/** Which packet documents this signer has confirmed reading (kept in this browser; each confirmation is also logged server-side). */
export function useReviewed(dealId: string): { reviewed: Set<string>; ready: boolean; markReviewed: (id: string) => void } {
  const [reviewed, setReviewed] = useState<Set<string>>(new Set());
  const [ready, setReady] = useState(false);
  useEffect(() => {
    try {
      setReviewed(new Set(JSON.parse(localStorage.getItem(key(dealId)) ?? "[]") as string[]));
    } catch {
      /* start empty */
    }
    setReady(true);
  }, [dealId]);
  const markReviewed = useCallback(
    (id: string) => {
      setReviewed((prev) => {
        const next = new Set(prev).add(id);
        try {
          localStorage.setItem(key(dealId), JSON.stringify([...next]));
        } catch {
          /* private mode: state still holds for this visit */
        }
        return next;
      });
      void fetch(`/api/onboarding/deal/${dealId}/documents`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ documentId: id }),
      });
    },
    [dealId],
  );
  return { reviewed, ready, markReviewed };
}

export const isSigned = (state: string): boolean => !["plan_configured", "schedules_assembled"].includes(state);
