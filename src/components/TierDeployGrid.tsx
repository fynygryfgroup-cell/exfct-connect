import Link from "next/link";
import { RTFCT_CONNECT_TIERS } from "@/lib/rtfct-connect-tiers";

const tierParams: Record<string, string> = {
  foundation: "foundation",
  advanced: "advanced",
  dedicated_substrate: "dedicated",
  sovereign_vault: "sovereign",
};

export function TierDeployGrid(): JSX.Element {
  return (
    <div className="border border-accent-slate bg-obsidian p-6 text-bone">
      <p className="font-mono text-xs uppercase tracking-institutional text-accent-gold">Deployment tiers</p>
      <h2 className="mt-3 font-heading text-2xl font-semibold uppercase tracking-wider text-bone">
        Initialize the Required Substrate
      </h2>
      <div className="mt-6 grid gap-px bg-accent-slate md:grid-cols-2 xl:grid-cols-4">
        {RTFCT_CONNECT_TIERS.map((tier) => (
          <article key={tier.id} className="flex min-h-72 flex-col bg-obsidian p-5">
            <p className="font-mono text-xs uppercase tracking-institutional text-accent-gold">{tier.ordinal}</p>
            <h3 className="mt-3 font-heading text-xl font-semibold uppercase tracking-wider text-bone">{tier.name}</h3>
            <p className="mt-2 font-mono text-sm text-bone/65">{tier.priceLabel}</p>
            <p className="mt-4 flex-1 text-sm leading-6 text-bone/70">{tier.summary}</p>
            <Link
              href={`/checkout/select?tier=${tierParams[tier.id]}`}
              className="mt-5 border border-accent-gold px-4 py-3 text-center font-mono text-xs uppercase tracking-institutional text-accent-gold transition-colors hover:bg-accent-gold hover:text-obsidian"
            >
              Deploy {tier.name}
            </Link>
          </article>
        ))}
      </div>
    </div>
  );
}
