import type { ReactNode } from "react";
import { PrintLockupHeader } from "@/components/print/PrintLockupHeader";

export type PrintLegalArticleProps = {
  children: ReactNode;
  /** Mono line directly under the lockup (optional). */
  metaLine?: string;
  /** Upper mono strip at the bottom of the printable sheet (optional). */
  footerMeta?: string;
};

export function PrintLegalArticle(props: PrintLegalArticleProps): JSX.Element {
  return (
    <article
      className={[
        "mx-auto box-border max-w-[8.5in] border border-black bg-white text-black shadow-none",
        "p-12 font-[family-name:'Times_New_Roman',Times,serif] text-[11pt] leading-[1.35]",
        "[-webkit-print-color-adjust:exact] [print-color-adjust:exact]",
        "print:m-0 print:max-w-none print:border-0 print:p-0 print:shadow-none",
        "[&_strong]:font-semibold",
      ].join(" ")}
    >
      <PrintLockupHeader />
      {props.metaLine ? (
        <p className="mt-3 font-mono text-[8pt] font-semibold uppercase tracking-[0.14em] text-black">{props.metaLine}</p>
      ) : null}
      <div className="mt-6 [&_h1]:font-mono [&_h1]:text-[13pt] [&_h1]:font-semibold [&_h1]:uppercase [&_h1]:tracking-[0.06em] [&_h1]:text-black">
        {props.children}
      </div>
      {props.footerMeta ? (
        <p className="mt-10 border-t border-black pt-3 font-mono text-[7pt] uppercase tracking-[0.12em] text-neutral-700">
          {props.footerMeta}
        </p>
      ) : null}
    </article>
  );
}
