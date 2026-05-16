import type { Metadata } from "next";
import { CancellationPolicyPrintArticle } from "@/components/legal/documents/CancellationPolicyDocument";

export const metadata: Metadata = {
  title: "Cancellation Policy · Printable",
  description: "Return & Cancellation Policy — GC-grade printable routing.",
};

export default function PrintCancellationPage(): JSX.Element {
  return <CancellationPolicyPrintArticle />;
}
