import type { ReactNode } from "react";
import { PrintLegalArticle } from "@/components/print/PrintLegalArticle";
import { TermsOfServiceSections, type TermsPrimitives } from "@/components/legal/documents/terms-of-service-sections";

export function createTermsPrimitives(variant: "marketing" | "print"): TermsPrimitives {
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
      <h2 className="mt-12 border-t border-black pt-4 font-mono text-[11pt] font-semibold uppercase tracking-[0.06em] text-black">
        {children}
      </h2>
    ) : (
      <h2 className="font-heading text-xl font-semibold uppercase tracking-wide text-bone">{children}</h2>
    );

  const ItalicLead = ({ children }: { children: ReactNode }): JSX.Element =>
    print ? (
      <div className="leading-relaxed font-[family-name:'Times_New_Roman',Times,serif] text-[11pt] italic text-neutral-800">
        {children}
      </div>
    ) : (
      <p className="leading-relaxed italic text-bone/85">{children}</p>
    );

  const PlainEm = ({ children }: { children: ReactNode }): JSX.Element =>
    print ? (
      <em className="font-[family-name:'Times_New_Roman',Times,serif] text-[11pt] text-neutral-800 not-italic">
        {children}
      </em>
    ) : (
      <em className="italic text-bone/85">{children}</em>
    );

  const AddressBlock = ({ children }: { children: ReactNode }): JSX.Element =>
    print ? (
      <address className="not-italic font-[family-name:'Times_New_Roman',Times,serif] text-[11pt] leading-relaxed text-black">
        {children}
      </address>
    ) : (
      <address className="not-italic">{children}</address>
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
    ItalicLead,
    PlainEm,
    AddressBlock,
    DocP,
    Strong,
    Hr,
    linkClass: print ? "text-black underline underline-offset-2" : "text-accent-gold underline underline-offset-4 transition-colors hover:text-bone",
  };
}

export function TermsOfServiceMarketingArticle(): JSX.Element {
  const primitives = createTermsPrimitives("marketing");
  return (
    <article className="mx-auto max-w-3xl px-6 py-12 font-mono text-[0.9375rem] font-normal leading-relaxed text-bone/90 [&_a]:text-accent-gold [&_a]:underline [&_a]:underline-offset-4 [&_a]:hover:text-bone">
      <TermsOfServiceSections primitives={primitives} />
    </article>
  );
}

export function TermsOfServicePrintArticle(): JSX.Element {
  const primitives = createTermsPrimitives("print");
  return (
    <PrintLegalArticle
      footerMeta="CIVITAS GROUP LLC (EXFCT) · Terms of Service · GC-grade printable · May 15, 2026"
      metaLine="Terms of service · Last updated May 15, 2026 · Printable routing"
    >
      <TermsOfServiceSections primitives={primitives} />
    </PrintLegalArticle>
  );
}
