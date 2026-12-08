import type { ReactNode } from "react";
import { PrintLegalArticle } from "@/components/print/PrintLegalArticle";
import { PrivacyPolicySections, type PrivacyPrimitives } from "@/components/legal/documents/privacy-policy-sections";

function UsResidentsTable(props: { variant: "marketing" | "print" }): JSX.Element {
  const print = props.variant === "print";
  const td = print ? "border border-black px-3 py-2 align-top text-[10pt] text-black" : "border border-accent-slate px-3 py-2 align-top";
  const th = print
    ? "border border-black bg-neutral-100 px-3 py-2 text-left font-mono text-[9pt] font-semibold uppercase tracking-wide text-black"
    : "border border-accent-slate px-3 py-2 text-left font-semibold text-bone";
  const theadTr = print ? "border-b border-black bg-neutral-100" : "border-b border-accent-slate bg-accent-slate/20";
  const tbodyCls = print ? "text-black" : "text-bone/85";
  const tdStrong = print ? `${td} font-semibold text-black` : `${td} font-semibold text-bone`;

  return (
    <div className={print ? "overflow-x-auto print:overflow-visible" : "overflow-x-auto"}>
      <table
        className={
          print
            ? "w-full border-collapse border border-black text-left text-[10pt]"
            : "w-full border-collapse border border-accent-slate text-left text-sm"
        }
      >
        <thead>
          <tr className={theadTr}>
            <th className={th}>Category</th>
            <th className={th}>Examples</th>
            <th className={th}>Collected</th>
          </tr>
        </thead>
        <tbody className={tbodyCls}>
          <tr>
            <td className={tdStrong}>A. Identifiers</td>
            <td className={td}>Real name, alias, postal address, telephone, IP address, email address</td>
            <td className={tdStrong}>YES</td>
          </tr>
          <tr>
            <td className={tdStrong}>B. Personal info categories</td>
            <td className={td}>Name, contact information, employment history, financial info</td>
            <td className={tdStrong}>YES</td>
          </tr>
          <tr>
            <td className={tdStrong}>C. Protected classification</td>
            <td className={td}>Gender, age, demographic data</td>
            <td className={tdStrong}>YES</td>
          </tr>
          <tr>
            <td className={tdStrong}>D. Commercial info</td>
            <td className={td}>Transaction information, purchase history</td>
            <td className={tdStrong}>YES</td>
          </tr>
          <tr>
            <td className={tdStrong}>E. Biometric info</td>
            <td className={td}>Fingerprints and voiceprints</td>
            <td className={tdStrong}>NO</td>
          </tr>
          <tr>
            <td className={tdStrong}>F. Internet activity</td>
            <td className={td}>Browsing history, interactions with websites/ads</td>
            <td className={tdStrong}>YES</td>
          </tr>
          <tr>
            <td className={tdStrong}>G. Geolocation data</td>
            <td className={td}>Device location (imprecise)</td>
            <td className={tdStrong}>YES</td>
          </tr>
          <tr>
            <td className={tdStrong}>H. Audio/Visual info</td>
            <td className={td}>Call recordings created in connection with business activities</td>
            <td className={tdStrong}>YES</td>
          </tr>
          <tr>
            <td className={tdStrong}>I. Professional info</td>
            <td className={td}>Business contact details, job titles</td>
            <td className={tdStrong}>YES</td>
          </tr>
          <tr>
            <td className={tdStrong}>J. Education info</td>
            <td className={td}>Student records</td>
            <td className={tdStrong}>NO</td>
          </tr>
          <tr>
            <td className={tdStrong}>K. Inferences</td>
            <td className={td}>Inferences drawn from collected personal information</td>
            <td className={tdStrong}>YES</td>
          </tr>
          <tr>
            <td className={tdStrong}>L. Sensitive info</td>
            <td className={td}>Account login info, financial info, precise geolocation</td>
            <td className={tdStrong}>YES</td>
          </tr>
        </tbody>
      </table>
    </div>
  );
}

export function createPrivacyPrimitives(variant: "marketing" | "print"): PrivacyPrimitives {
  const print = variant === "print";

  const DocTitle = ({ children }: { children: ReactNode }): JSX.Element =>
    print ? (
      <h1 className="font-mono text-[14pt] font-semibold uppercase tracking-[0.06em] text-black">{children}</h1>
    ) : (
      <h1 className="font-heading text-2xl font-semibold uppercase tracking-wider text-bone sm:text-3xl">{children}</h1>
    );

  const LastUpdatedLine = (): JSX.Element =>
    print ? (
      <p className="font-mono text-[8pt] font-semibold uppercase tracking-[0.12em] text-black">Last updated May 15, 2026</p>
    ) : (
      <p className="text-bone/80">
        <strong className="font-semibold text-bone">Last updated May 15, 2026</strong>
      </p>
    );

  const RadicalWrap = ({ children }: { children: ReactNode }): JSX.Element =>
    print ? (
      <div className="my-6 space-y-3 border border-black bg-neutral-50 p-4">{children}</div>
    ) : (
      <section className="mt-10 space-y-5 border-l-2 border-accent-gold pl-5">{children}</section>
    );

  const RadicalH2 = ({ children }: { children: ReactNode }): JSX.Element =>
    print ? (
      <h2 className="border-b border-black pb-2 font-mono text-[11pt] font-semibold uppercase tracking-[0.06em] text-black">
        {children}
      </h2>
    ) : (
      <h2 className="font-heading text-lg font-semibold uppercase tracking-wide text-bone">{children}</h2>
    );

  const LeadH2 = ({ children }: { children: ReactNode }): JSX.Element =>
    print ? (
      <h2 className="mt-10 border-t border-black pt-4 font-mono text-[11pt] font-semibold uppercase tracking-[0.06em] text-black">
        {children}
      </h2>
    ) : (
      <h2 className="font-heading text-lg font-semibold uppercase tracking-wide text-bone">{children}</h2>
    );

  const SectionH2 = ({ children }: { children: ReactNode }): JSX.Element =>
    print ? (
      <h2 className="mt-10 border-t border-black pt-4 font-mono text-[11pt] font-semibold uppercase tracking-[0.06em] text-black">
        {children}
      </h2>
    ) : (
      <h2 className="font-heading text-xl font-semibold uppercase tracking-wide text-bone">{children}</h2>
    );

  const EmphasisH2 = ({ children }: { children: ReactNode }): JSX.Element =>
    print ? (
      <h2 className="mt-12 border-t border-black pt-4 font-mono text-[11pt] font-semibold uppercase tracking-[0.06em] text-black">
        {children}
      </h2>
    ) : (
      <h2 className="font-heading text-xl font-semibold uppercase tracking-wide text-accent-gold">{children}</h2>
    );

  const ItalicLead = ({ children }: { children: ReactNode }): JSX.Element =>
    print ? (
      <div className="italic font-[family-name:'Times_New_Roman',Times,serif] text-[11pt] text-neutral-800">{children}</div>
    ) : (
      <p className="italic text-bone/75">{children}</p>
    );

  const PlainEm = ({ children }: { children: ReactNode }): JSX.Element =>
    print ? (
      <em className="font-[family-name:'Times_New_Roman',Times,serif] text-[11pt] font-semibold text-neutral-900 not-italic">
        {children}
      </em>
    ) : (
      <em className="text-bone/85">{children}</em>
    );

  const AddressBlock = ({ children }: { children: ReactNode }): JSX.Element =>
    print ? (
      <address className="not-italic font-[family-name:'Times_New_Roman',Times,serif] text-[11pt] leading-relaxed text-black">
        {children}
      </address>
    ) : (
      <address className="not-italic leading-relaxed text-bone/90">{children}</address>
    );

  const DocP = ({ children }: { children: ReactNode }): JSX.Element =>
    print ? (
      <p className="leading-relaxed font-[family-name:'Times_New_Roman',Times,serif] text-[11pt] text-black">{children}</p>
    ) : (
      <p className="leading-relaxed">{children}</p>
    );

  const Strong = ({ children }: { children: ReactNode }): JSX.Element =>
    print ? (
      <strong className="font-semibold text-black">{children}</strong>
    ) : (
      <strong className="font-semibold text-bone">{children}</strong>
    );

  const Hr = (): JSX.Element =>
    print ? <hr className="my-10 border-black" /> : <hr className="my-10 border-accent-slate" />;

  return {
    DocTitle,
    LastUpdatedLine,
    RadicalWrap,
    RadicalH2,
    LeadH2,
    SectionH2,
    EmphasisH2,
    ItalicLead,
    PlainEm,
    AddressBlock,
    DocP,
    Strong,
    Hr,
    UsResidentsTable: () => <UsResidentsTable variant={variant} />,
    linkClass: print ? "text-black underline underline-offset-2" : "text-accent-gold underline underline-offset-4 transition-colors hover:text-bone",
  };
}

export function PrivacyPolicyMarketingArticle(): JSX.Element {
  const primitives = createPrivacyPrimitives("marketing");
  return (
    <article className="mx-auto max-w-3xl px-6 py-12 font-mono text-[0.9375rem] font-normal leading-relaxed text-bone/90 [&_a]:text-accent-gold [&_a]:underline [&_a]:underline-offset-4 [&_a]:hover:text-bone">
      <PrivacyPolicySections primitives={primitives} />
    </article>
  );
}

export function PrivacyPolicyPrintArticle(): JSX.Element {
  const primitives = createPrivacyPrimitives("print");
  return (
    <PrintLegalArticle
      footerMeta="CIVITAS GROUP LLC (EXFCT) · Privacy notice · GC-grade printable · May 15, 2026"
      metaLine="Privacy policy · Last updated May 15, 2026 · Printable routing"
    >
      <PrivacyPolicySections primitives={primitives} />
    </PrintLegalArticle>
  );
}
