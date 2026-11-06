import Link from "next/link";

export function TierDeployGrid(): JSX.Element {
  return (
    <div className="border border-accent-slate bg-obsidian p-6 text-bone">
      <p className="font-mono text-xs uppercase tracking-institutional text-accent-gold">Plans</p>
      <h2 className="mt-3 font-heading text-2xl font-semibold uppercase tracking-wider text-bone">
        Record and Clearance + Record
      </h2>
      <p className="mt-4 max-w-2xl text-sm leading-6 text-bone/70">
        Five Record tiers and five Clearance + Record tiers, billed yearly or monthly.
      </p>
      <Link
        href="/checkout/select"
        className="mt-6 inline-block border border-accent-gold px-4 py-3 font-mono text-xs uppercase tracking-institutional text-accent-gold transition-colors hover:bg-accent-gold hover:text-obsidian"
      >
        See plans
      </Link>
    </div>
  );
}
