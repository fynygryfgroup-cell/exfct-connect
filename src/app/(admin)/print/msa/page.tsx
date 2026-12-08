import type { Metadata } from "next";
import { PrintLegalArticle } from "@/components/print/PrintLegalArticle";
import { MsaDocument } from "@/components/legal/MsaDocument";

export const metadata: Metadata = {
  title: "MSA · Printable",
  description: "CIVITAS GROUP LLC Master Services Agreement v2.6 — printable routing.",
};

export default function PrintMsaPage(): JSX.Element {
  return (
    <PrintLegalArticle metaLine="Master services agreement · version 2.6 · october 2026">
      <MsaDocument omitOuterShell />
    </PrintLegalArticle>
  );
}
