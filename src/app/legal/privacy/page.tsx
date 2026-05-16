import type { Metadata } from "next";
import { PrivacyPolicyMarketingArticle } from "@/components/legal/documents/PrivacyPolicyDocument";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description: "Privacy Notice for CIVITAS LLC (doing business as RTFCT).",
};

export default function PrivacyPolicyPage(): JSX.Element {
  return <PrivacyPolicyMarketingArticle />;
}
