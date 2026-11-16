import Link from "next/link";
import {
  commitHref,
  fetchPublicPlans,
  formatUsd,
  rtfctSiteUrl,
  type PlanInterval,
  type PublicPlan,
} from "@/lib/public-plans";

export const runtime = "edge";

export const metadata = { title: "Select a plan — RTFCT Connect" };

const INTERVALS: { id: PlanInterval; label: string }[] = [
  { id: "yearly", label: "Yearly" },
  { id: "monthly", label: "Monthly" },
];

function PlanCard(props: { plan: PublicPlan; interval: PlanInterval }): JSX.Element {
  const price = props.plan[props.interval];
  return (
    <article className="flex flex-col bg-obsidian p-8">
      <h3 className="font-heading text-2xl uppercase tracking-wider text-bone">{props.plan.name}</h3>
      <p className="mt-4 font-mono text-lg text-accent-gold">
        {formatUsd(price.amount)}
        <span className="text-sm text-bone/60">{props.interval === "yearly" ? " / year" : " / month"}</span>
      </p>
      <p className="mt-4 flex-1 text-sm leading-7 text-bone/70">{props.plan.fit}</p>
      <a
        href={commitHref(price.code)}
        className="mt-8 border border-accent-gold px-4 py-3 text-center font-mono text-xs uppercase tracking-institutional text-accent-gold transition-colors hover:bg-accent-gold hover:text-obsidian"
      >
        Choose {props.plan.name}
      </a>
    </article>
  );
}

function PlanGroup(props: { title: string; plans: PublicPlan[]; interval: PlanInterval }): JSX.Element {
  return (
    <section className="mt-16">
      <h2 className="font-heading text-xl uppercase tracking-wider text-bone">{props.title}</h2>
      <div className="mt-6 grid gap-px bg-accent-slate/40 md:grid-cols-2 xl:grid-cols-5">
        {props.plans.map((plan) => (
          <PlanCard key={plan.base} plan={plan} interval={props.interval} />
        ))}
      </div>
    </section>
  );
}

export default async function CheckoutSelectPage(props: {
  searchParams: Record<string, string | string[] | undefined>;
}): Promise<JSX.Element> {
  const interval: PlanInterval = props.searchParams.interval === "monthly" ? "monthly" : "yearly";
  const catalogue = await fetchPublicPlans();

  return (
    <div className="px-8 py-12 md:px-12 lg:px-16">
      <header className="mx-auto max-w-3xl text-center">
        <p className="font-mono text-xs uppercase tracking-institutional text-accent-gold">RTFCT Connect</p>
        <h1 className="mt-6 font-heading text-3xl uppercase md:text-5xl">Select a plan</h1>
        <p className="mt-6 text-base leading-8 text-bone/75">
          Choose a plan, then enter your company details. We send the MSA and order form for signature; billing and
          provisioning start once it is signed.
        </p>
      </header>

      {catalogue ?
        <>
          <nav aria-label="Billing interval" className="mt-12 flex justify-center gap-px">
            {INTERVALS.map((option) => (
              <Link
                key={option.id}
                href={`/checkout/select?interval=${option.id}`}
                aria-current={option.id === interval ? "page" : undefined}
                className={`border px-6 py-3 font-mono text-xs uppercase tracking-institutional ${
                  option.id === interval ?
                    "border-accent-gold bg-accent-gold text-obsidian"
                  : "border-accent-slate/50 text-bone/70 hover:border-accent-gold"
                }`}
              >
                {option.label}
              </Link>
            ))}
          </nav>
          {interval === "monthly" ?
            <p className="mt-4 text-center text-xs uppercase tracking-institutional text-bone/50">
              Monthly is the yearly price ÷ 10 · pay yearly for two months free
            </p>
          : null}
          <PlanGroup title="Record" plans={catalogue.record} interval={interval} />
          <PlanGroup title="Clearance + Record" plans={catalogue.clearance} interval={interval} />
        </>
      : <p className="mx-auto mt-16 max-w-xl text-center text-sm leading-7 text-bone/75">
          Plans could not be loaded right now. See them at{" "}
          <a className="text-accent-gold underline" href={`${rtfctSiteUrl()}/plans`}>
            rtfct.net/plans
          </a>
          .
        </p>
      }

      {catalogue?.addons.map((addon) => (
        <p key={addon.base} className="mx-auto mt-16 max-w-xl text-center text-sm leading-7 text-bone/75">
          <span className="uppercase tracking-institutional text-bone">Add {addon.name}</span>{" "}
          {formatUsd(addon[interval].amount)}/{interval === "yearly" ? "yr" : "mo"}, billed separately. {addon.fit} Add it to
          any Firm or Enterprise plan at checkout. Included with Sovereign.
        </p>
      ))}
      <p className="mx-auto mt-16 max-w-xl text-center text-sm leading-7 text-bone/60">
        {catalogue?.addons.some((a) => a.base === "tribunal") ? "White-label is" : "Tribunal (agent-level governance) is in private preview, and white-label is"} by
        partner application. Request {catalogue?.addons.some((a) => a.base === "tribunal") ? "it" : "either"} from{" "}
        <a className="text-accent-gold underline" href={`${rtfctSiteUrl()}/plans`}>
          rtfct.net/plans
        </a>
        .
      </p>
    </div>
  );
}
