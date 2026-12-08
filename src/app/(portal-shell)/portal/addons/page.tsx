import Link from "next/link";

export const runtime = "edge";

const ADDONS = [
  { name: "TRIBUNAL", fit: "Agent-action tracing (Schedule C)." },
  { name: "Forensic rider", fit: "Forensic reconstruction support." },
  { name: "Dedicated infrastructure rider", fit: "Single-tenant substrate." },
  { name: "Extended retention rider", fit: "Retention beyond 1,095 days." },
];

export default function AddonsPage(): JSX.Element {
  return (
    <div className="flex flex-col gap-8">
      <h1 className="text-2xl font-medium uppercase tracking-institutional">Add-ons</h1>
      <div className="grid gap-px bg-bone/20 md:grid-cols-2">
        {ADDONS.map((a) => (
          <section key={a.name} className="bg-obsidian p-6">
            <h2 className="text-sm font-medium uppercase tracking-institutional">{a.name}</h2>
            <p className="mt-2 text-xs text-bone/60">{a.fit}</p>
          </section>
        ))}
      </div>
      <p className="text-xs text-bone/50">
        Add-ons are priced under Pricing Schedule Version 2026.2 and attach as riders.{" "}
        <Link href="/order" className="underline">Configure an order</Link>.
      </p>
    </div>
  );
}
