import type { Metadata } from "next";
import { TermsOfServicePrintArticle } from "@/components/legal/documents/TermsOfServiceDocument";

export const metadata: Metadata = {
  title: "Terms of Service · Printable",
  description: "Terms of Service — GC-grade printable routing.",
};

export default function PrintTermsPage(): JSX.Element {
  return <TermsOfServicePrintArticle />;
}
