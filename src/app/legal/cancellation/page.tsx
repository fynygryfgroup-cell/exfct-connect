import type { Metadata } from "next";
import { CancellationPolicyMarketingArticle } from "@/components/legal/documents/CancellationPolicyDocument";

export const metadata: Metadata = {
  title: "Return & Cancellation Policy",
  description: "Return and cancellation policy for CIVITAS LLC (doing business as RTFCT).",
};

export default function CancellationPolicyPage(): JSX.Element {
  return <CancellationPolicyMarketingArticle />;
}
