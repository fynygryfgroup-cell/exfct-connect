"use client";

import { type FormEvent, useState } from "react";

const PRO_CRM_INTAKE_URL = "https://pro-crm-intake-worker.anthony-5ed.workers.dev";
const PRO_CRM_ENTITY_SOURCE = "RAD04-19-RTFCT";

type IntakeResponse = {
  success?: boolean;
  id?: string;
  error?: string;
};

type Props = {
  layout?: "sidebar";
};

async function readJson<T>(response: Response): Promise<T> {
  const text = await response.text();
  try {
    return (text ? JSON.parse(text) : {}) as T;
  } catch {
    return {} as T;
  }
}

function splitEmails(raw: string): string[] {
  return [...new Set(raw.split(/[,;\n]+/).map((s) => s.trim().toLowerCase()).filter(Boolean))];
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const sidebarTriggerClass =
  "w-full border border-bone px-3 py-2 text-center font-mono text-[10px] uppercase tracking-institutional text-bone transition-colors hover:border-accent-gold hover:text-accent-gold focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent-gold";

export function HeaderBriefingShare(props: Props): JSX.Element {
  const [open, setOpen] = useState(false);
  const [colleagueEmailsRaw, setColleagueEmailsRaw] = useState("");
  const [pending, setPending] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    const colleagueEmails = splitEmails(colleagueEmailsRaw).filter((e) => EMAIL_RE.test(e));
    if (!colleagueEmails.length) {
      setError("Enter at least one valid email address.");
      setStatus(null);
      return;
    }

    setPending(true);
    setStatus(null);
    setError(null);

    const gc_email = colleagueEmails[0];

    try {
      const response = await fetch(PRO_CRM_INTAKE_URL, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          gc_email,
          entity_source: PRO_CRM_ENTITY_SOURCE,
        }),
      });
      const body = await readJson<IntakeResponse>(response);
      setPending(false);

      if (!response.ok) {
        setError(typeof body.error === "string" ? body.error : "intake_request_failed");
        return;
      }

      if (body.success === true && typeof body.id === "string") {
        setStatus(`Disposition intake acknowledged. Reference: ${body.id}`);
        setColleagueEmailsRaw("");
        return;
      }

      setError("unexpected_intake_response");
    } catch {
      setPending(false);
      setError("intake_unreachable");
    }
  }

  return (
    <>
      <button
        type="button"
        className={props.layout === "sidebar" ? sidebarTriggerClass : sidebarTriggerClass}
        onClick={() => {
          setOpen(true);
          setStatus(null);
          setError(null);
        }}
      >
        Share Briefing
      </button>

      {open ?
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 px-4">
          <div
            aria-modal="true"
            role="dialog"
            className="w-full max-w-xl border border-accent-slate bg-obsidian p-6 text-bone shadow-2xl"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="font-mono text-xs uppercase tracking-institutional text-accent-gold">
                  Secure Briefing Route
                </p>
                <h2 className="mt-3 font-heading text-2xl font-semibold uppercase tracking-wider text-bone">
                  Forward to Legal
                </h2>
              </div>
              <button
                type="button"
                className="font-mono text-xs uppercase tracking-institutional text-accent-slate transition-colors hover:text-accent-gold"
                onClick={() => setOpen(false)}
              >
                Close
              </button>
            </div>

            <form className="mt-6 space-y-4" onSubmit={submit}>
              <label className="block">
                <span className="font-mono text-xs uppercase tracking-institutional text-accent-gold">
                  Counsel / GC Email
                </span>
                <p className="mt-1 font-sans text-xs text-bone/50">
                  Enter the General Counsel or designated counsel email for institutional intake. If multiple addresses are
                  comma-separated, only the first validated address is transmitted.
                </p>
                <input
                  required
                  type="text"
                  autoComplete="email"
                  placeholder="gc@firm.com"
                  className="mt-2 w-full border border-accent-slate bg-obsidian px-4 py-3 text-bone outline-none transition-colors focus:border-accent-gold"
                  value={colleagueEmailsRaw}
                  onChange={(event) => setColleagueEmailsRaw(event.target.value)}
                />
              </label>
              <button
                disabled={pending}
                className="w-full border border-accent-gold bg-accent-gold px-5 py-4 font-mono text-xs uppercase tracking-institutional text-obsidian transition-opacity hover:opacity-90 disabled:opacity-50"
              >
                {pending ? "Sending..." : "Send Briefing Securely"}
              </button>
            </form>

            {status ? <p className="mt-4 border border-accent-gold bg-accent-gold/10 p-3 text-sm text-bone">{status}</p> : null}
            {error ? <p className="mt-4 border border-red-400/40 bg-red-950/30 p-3 text-sm text-red-200">{error}</p> : null}
          </div>
        </div>
      : null}
    </>
  );
}
