"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";

type Me = { email: string; role: string; org: { name: string }; brand: { name?: string; logoUrl?: string; accent?: string } };

const RAIL = [
  { href: "/portal", label: "Queue" },
  { href: "/portal/vault", label: "Vault" },
  { href: "/portal/meters", label: "Meters" },
  { href: "/portal/addons", label: "Add-ons" },
  { href: "/portal/slots/rtfct", label: "RTFCT" },
];

/** Portal shell: brand manifest loader, left rail, concierge drawer placeholder. */
export function PortalChrome(props: { children: ReactNode }): JSX.Element {
  const pathname = usePathname();
  const [me, setMe] = useState<Me | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [concierge, setConcierge] = useState(false);

  useEffect(() => {
    void fetch("/api/portal/me", { cache: "no-store" })
      .then(async (r) => ({ ok: r.ok, body: (await r.json()) as Me & { error?: string } }))
      .then(({ ok, body }) => (ok ? setMe(body) : setError(body.error ?? "unavailable")))
      .catch(() => setError("unavailable"));
  }, []);

  if (error === "unauthenticated") {
    return (
      <main className="flex min-h-screen items-center justify-center bg-obsidian text-bone">
        <Link href={`/account/login?next=${encodeURIComponent(pathname)}`} className="border border-bone/30 px-6 py-3 text-xs uppercase tracking-institutional hover:border-bone">
          Sign in to your portal
        </Link>
      </main>
    );
  }

  const accent = me?.brand.accent && /^#[0-9a-fA-F]{6}$/.test(me.brand.accent) ? me.brand.accent : undefined;
  return (
    <div className="flex min-h-screen bg-obsidian text-bone" style={accent ? ({ "--portal-accent": accent } as React.CSSProperties) : undefined}>
      <nav className="flex w-56 shrink-0 flex-col border-r border-bone/20">
        <div className="border-b border-bone/20 p-6">
          {me?.brand.logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={me.brand.logoUrl} alt={me.brand.name ?? me.org.name} className="h-8" />
          ) : (
            <p className="text-sm font-medium uppercase tracking-institutional">{me?.brand.name ?? me?.org.name ?? "RTFCT"}</p>
          )}
          {me ? <p className="mt-2 text-[10px] uppercase tracking-institutional text-bone/50">{me.role.replace("_", " ")}</p> : null}
        </div>
        <ul className="flex-1">
          {RAIL.map((item) => {
            const active = item.href === "/portal" ? pathname === "/portal" : pathname.startsWith(item.href);
            return (
              <li key={item.href}>
                <Link href={item.href} className={`block border-l-4 px-6 py-4 text-xs uppercase tracking-institutional ${active ? "border-accent-gold text-bone" : "border-transparent text-bone/60 hover:text-bone"}`}>
                  {item.label}
                </Link>
              </li>
            );
          })}
        </ul>
        <button type="button" onClick={() => setConcierge(true)} className="border-t border-bone/20 px-6 py-4 text-left text-xs uppercase tracking-institutional text-bone/60 hover:text-bone">
          Concierge
        </button>
      </nav>
      <main className="min-w-0 flex-1 p-8">{error && error !== "unauthenticated" ? <p className="text-sm text-bone/70">Portal unavailable — {error}</p> : props.children}</main>
      {concierge ? (
        <aside className="fixed inset-y-0 right-0 z-20 w-96 border-l border-bone/20 bg-obsidian p-6">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-medium uppercase tracking-institutional text-bone/60">Concierge</h2>
            <button type="button" onClick={() => setConcierge(false)} className="text-xs uppercase tracking-institutional text-bone/60 hover:text-bone">
              Close
            </button>
          </div>
          <p className="mt-6 text-sm text-bone/70">CONCIERGE IS NOT YET AVAILABLE. This drawer is a placeholder.</p>
        </aside>
      ) : null}
    </div>
  );
}
