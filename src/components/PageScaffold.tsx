import Link from "next/link";

import { ContentModule } from "@/components/ContentModule";
import { TierDeployGrid } from "@/components/TierDeployGrid";
import type { PageDefinition } from "@/lib/site-map";

type PageScaffoldProps = {
  page: PageDefinition;
};

const VANGUARD_LEAD_IN = "The Vanguard Application";
const HIGHEST_COMMON_DENOMINATOR_LEAD_IN = "The Highest Common Denominator";
const STANDALONE_LEAD_INS = [
  VANGUARD_LEAD_IN,
  HIGHEST_COMMON_DENOMINATOR_LEAD_IN,
  "COURT-READY ARTIFACT GENERATION",
  "CRYPTOGRAPHIC SIGNING",
  "TRIPLE-MODE POLICY INGESTION",
  "THE DEPLOYMENT ROADMAP",
  "ABSOLUTE LLM AGNOSTICISM",
];

function BodyParagraph(props: { paragraph: string }): JSX.Element {
  const leadIn = STANDALONE_LEAD_INS.find((value) => props.paragraph.startsWith(`${value} `));

  if (leadIn) {
    return (
      <p>
        <span className="block font-medium text-bone">{leadIn}</span>
        <span className="block">{props.paragraph.slice(leadIn.length + 1)}</span>
      </p>
    );
  }

  const jurisdictionMatch = props.paragraph.match(/^(Colorado .*?\)|Texas .*?\)|California .*?\))\s+(.*)$/);
  if (jurisdictionMatch) {
    return (
      <p>
        <span className="block font-medium text-bone">{jurisdictionMatch[1]}</span>
        <span className="block">{jurisdictionMatch[2]}</span>
      </p>
    );
  }

  const numberedMatch = props.paragraph.match(/^(\d+\.\s+)([^:]+):(.*)$/);
  if (numberedMatch) {
    return (
      <p className="pl-6">
        <span className="font-medium text-bone">
          {numberedMatch[1]}
          {numberedMatch[2]}:
        </span>
        {numberedMatch[3]}
      </p>
    );
  }

  const modeMatch = props.paragraph.match(/^(Mode \d+: .*?\))\s+(.*)$/);
  if (modeMatch) {
    return (
      <p>
        <span className="block font-medium text-bone">{modeMatch[1]}</span>
        <span className="block">{modeMatch[2]}</span>
      </p>
    );
  }

  const versionMatch = props.paragraph.match(/^(V\d+: .*?\))\.\s+(.*)$/);
  if (versionMatch) {
    return (
      <p>
        <span className="block font-medium text-bone">{versionMatch[1]}</span>
        <span className="block">{versionMatch[2]}</span>
      </p>
    );
  }

  return <p>{props.paragraph}</p>;
}

export function PageScaffold(props: PageScaffoldProps): JSX.Element {
  const bodyParagraphs = Array.isArray(props.page.body) ? props.page.body : [props.page.body];

  return (
    <article>
      <ContentModule id="hero" tone="obsidian" showTopRule={false}>
        <div className="max-w-3xl space-y-9">
          <h1 className="hyphens-auto break-words whitespace-pre-line font-heading text-3xl font-semibold uppercase tracking-wider text-bone md:text-5xl lg:text-6xl">
            {props.page.h1}
          </h1>
          <h2 className="hyphens-auto break-words font-mono text-2xl uppercase tracking-institutional text-accent-gold md:text-3xl lg:text-4xl">
            {props.page.h2}
          </h2>
          <div className="max-w-4xl space-y-6 font-sans text-lg font-normal leading-9 text-bone/80">
            {bodyParagraphs.map((paragraph) => (
              <BodyParagraph key={paragraph} paragraph={paragraph} />
            ))}
            {props.page.cta && props.page.ctaHref ? (
              <Link
                className="mt-2 inline-flex font-mono text-xs uppercase tracking-widest text-accent-gold underline-offset-4 transition-colors hover:text-bone focus:outline-none focus-visible:ring-1 focus-visible:ring-accent-gold"
                href={props.page.ctaHref}
              >
                {props.page.cta} ➔
              </Link>
            ) : null}
          </div>
        </div>
      </ContentModule>

      {props.page.href === "/architecture/dual-tier-scaling" || props.page.href === "/solutions/sovereign-vault" ? (
        <ContentModule id="deployment-tiers" tone="obsidian">
          <TierDeployGrid />
        </ContentModule>
      ) : null}

    </article>
  );
}
