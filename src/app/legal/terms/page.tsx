import type { Metadata } from "next";
import { TermsOfServiceMarketingArticle } from "@/components/legal/documents/TermsOfServiceDocument";

export const metadata: Metadata = {
  title: "Terms of Service",
  description: "Terms of Service for CIVITAS LLC (doing business as RTFCT).",
};

export default function TermsOfServicePage(): JSX.Element {
  return <TermsOfServiceMarketingArticle />;
}
