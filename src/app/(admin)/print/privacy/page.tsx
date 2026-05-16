import type { Metadata } from "next";
import { PrivacyPolicyPrintArticle } from "@/components/legal/documents/PrivacyPolicyDocument";

export const metadata: Metadata = {
  title: "Privacy Policy · Printable",
  description: "Privacy Notice — GC-grade printable routing.",
};

export default function PrintPrivacyPage(): JSX.Element {
  return <PrivacyPolicyPrintArticle />;
}
