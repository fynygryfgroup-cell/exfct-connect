"use client";

import { useCallback, useState } from "react";

type WireRowStatus = "Pending" | "EXECUTED";

type WireTransferRow = {
  id: string;
  clientName: string;
  contractAmount: number;
  tierSelected: string;
  status: WireRowStatus;
  wireAmountReceived: string;
};

function formatUsdWhole(amount: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
}

function parseWireAmount(raw: string): number | null {
  const trimmed = raw.trim().replace(/,/g, "");
  if (trimmed === "") return null;
  const n = Number(trimmed);
  if (!Number.isFinite(n)) return null;
  return n;
}

function amountsMatch(contractAmount: number, rawWire: string): boolean {
  const parsed = parseWireAmount(rawWire);
  if (parsed === null) return false;
  return parsed === contractAmount;
}

/** 16-character lowercase hex identifier for n8n correlation. */
function generateTransactionId(): string {
  const bytes = new Uint8Array(8);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

function webhookUrl(): string {
  const url = process.env.NEXT_PUBLIC_N8N_WEBHOOK_URL?.trim();
  if (url && /^https?:\/\//i.test(url)) return url;
  return "https://example.invalid/rtfct-n8n-wire-order-placeholder";
}

export default function VerifyWirePage(): JSX.Element {
  const [rows, setRows] = useState<WireTransferRow[]>(() => [
    {
      id: "wt_mock_sovereign_01",
      clientName: "Northwind Capital Partners LLC",
      contractAmount: 250_000,
      tierSelected: "Sovereign Vault",
      status: "Pending",
      wireAmountReceived: "",
    },
    {
      id: "wt_mock_dedicated_02",
      clientName: "Helios Manufacturing Group",
      contractAmount: 180_000,
      tierSelected: "Dedicated Substrate",
      status: "Pending",
      wireAmountReceived: "",
    },
    {
      id: "wt_mock_advanced_03",
      clientName: "Symurgh Labs (Pilot)",
      contractAmount: 78_000,
      tierSelected: "Advanced Substrate",
      status: "Pending",
      wireAmountReceived: "",
    },
  ]);

  const [executingId, setExecutingId] = useState<string | null>(null);
  const [rowErrors, setRowErrors] = useState<Record<string, string>>({});

  const updateWireAmount = useCallback((id: string, value: string) => {
    setRows((prev) => prev.map((r) => (r.id === id ? { ...r, wireAmountReceived: value } : r)));
    setRowErrors((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
  }, []);

  const executeRow = useCallback(async (row: WireTransferRow) => {
    if (row.status !== "Pending") return;
    if (!amountsMatch(row.contractAmount, row.wireAmountReceived)) return;

    setExecutingId(row.id);
    setRowErrors((prev) => {
      const next = { ...prev };
      delete next[row.id];
      return next;
    });

    const transactionId = generateTransactionId();
    const executionTimestamp = new Date().toISOString();
    const payload = {
      clientName: row.clientName,
      tierSelected: row.tierSelected,
      executionTimestamp,
      transactionId,
    };

    const url = webhookUrl();

    try {
      const response = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        throw new Error(`Webhook HTTP ${response.status}`);
      }

      setRows((prev) =>
        prev.map((r) => (r.id === row.id ? { ...r, status: "EXECUTED" as const } : r)),
      );
    } catch (e) {
      const message = e instanceof Error ? e.message : "Request failed";
      setRowErrors((prev) => ({ ...prev, [row.id]: message }));
    } finally {
      setExecutingId(null);
    }
  }, []);

  return (
    <div className="min-h-screen bg-obsidian px-4 py-10 text-bone md:px-8">
      <div className="mx-auto max-w-6xl">
        <header className="border-b border-accent-slate pb-6">
          <p className="font-mono text-[0.62rem] uppercase tracking-institutional text-accent-gold">
            Internal · Treasury verification
          </p>
          <h1 className="mt-2 font-heading text-2xl font-semibold uppercase tracking-wider text-bone md:text-3xl">
            Wire receipt ledger
          </h1>
          <p className="mt-3 max-w-2xl font-mono text-sm leading-relaxed text-bone/70">
            Match credited wires to executed contract amounts, then dispatch the order-form automation payload to n8n.
            Endpoint:{" "}
            <span className="break-all text-accent-gold">{webhookUrl()}</span>
          </p>
        </header>

        <div className="mt-8 overflow-x-auto rounded-none border border-accent-slate bg-black/20">
          <table className="w-full min-w-[880px] border-collapse font-mono text-sm">
            <thead>
              <tr className="border-b border-accent-slate bg-black/25 text-left text-[0.62rem] uppercase tracking-institutional text-bone/55">
                <th className="px-4 py-3 font-normal">Client</th>
                <th className="px-4 py-3 font-normal">Tier</th>
                <th className="px-4 py-3 font-normal">Contract amount</th>
                <th className="px-4 py-3 font-normal">Wire received ($)</th>
                <th className="px-4 py-3 font-normal">Verify</th>
                <th className="px-4 py-3 font-normal">Status</th>
                <th className="px-4 py-3 font-normal">Action</th>
              </tr>
            </thead>
            <tbody className="text-bone/90">
              {rows.map((row) => {
                const matched = amountsMatch(row.contractAmount, row.wireAmountReceived);
                const canExecute = row.status === "Pending" && matched && executingId !== row.id;
                const busy = executingId === row.id;

                return (
                  <tr key={row.id} className="border-b border-accent-slate/50 transition-colors hover:bg-white/[0.03]">
                    <td className="px-4 py-4 align-middle font-medium text-bone">{row.clientName}</td>
                    <td className="px-4 py-4 align-middle text-bone/80">{row.tierSelected}</td>
                    <td className="px-4 py-4 align-middle tabular-nums text-accent-gold">
                      {formatUsdWhole(row.contractAmount)}
                    </td>
                    <td className="px-4 py-4 align-middle">
                      <input
                        type="text"
                        inputMode="decimal"
                        autoComplete="off"
                        placeholder="0"
                        disabled={row.status === "EXECUTED"}
                        value={row.wireAmountReceived}
                        onChange={(event) => updateWireAmount(row.id, event.target.value)}
                        className="w-full min-w-[8rem] rounded-none border border-accent-slate bg-obsidian px-3 py-2 tabular-nums text-bone outline-none ring-0 transition-colors placeholder:text-bone/35 focus:border-accent-gold disabled:opacity-50"
                      />
                    </td>
                    <td className="px-4 py-4 align-middle">
                      {matched ?
                        <span className="inline-flex rounded-none border border-emerald-500/60 bg-emerald-950/40 px-2 py-1 text-[11px] font-semibold uppercase tracking-wider text-emerald-300">
                          MATCH
                        </span>
                      : <span className="text-bone/45">—</span>}
                    </td>
                    <td className="px-4 py-4 align-middle">
                      <span
                        className={
                          row.status === "EXECUTED" ?
                            "text-emerald-400"
                          : "text-amber-200/90"
                        }
                      >
                        {row.status === "EXECUTED" ? "EXECUTED" : "Pending"}
                      </span>
                      {rowErrors[row.id] ?
                        <p className="mt-2 max-w-xs text-xs leading-snug text-red-300">{rowErrors[row.id]}</p>
                      : null}
                    </td>
                    <td className="px-4 py-4 align-middle">
                      <button
                        type="button"
                        disabled={!canExecute || busy}
                        onClick={() => void executeRow(row)}
                        className="rounded-none border border-accent-gold bg-accent-gold/10 px-4 py-2 text-[11px] font-semibold uppercase tracking-institutional text-accent-gold transition-colors hover:bg-accent-gold/20 disabled:cursor-not-allowed disabled:border-accent-slate disabled:bg-transparent disabled:text-bone/35"
                      >
                        {busy ? "Executing…" : "Execute Order & Notify n8n"}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <p className="mt-8 font-mono text-[11px] uppercase tracking-institutional text-bone/45">
          Payload keys: clientName · tierSelected · executionTimestamp · transactionId (16-char hex)
        </p>
      </div>
    </div>
  );
}
