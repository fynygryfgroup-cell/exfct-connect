import type { Metadata } from "next";
import { MsaDocument } from "@/components/legal/MsaDocument";

export const metadata: Metadata = {
  title: "Master Services Agreement v2.6",
  description: "CIVITAS LLC Master Services Agreement Version 2.6 (October 2026)",
};

export default function LegalMsaV26Page(): JSX.Element {
  return (
    <div className="bg-obsidian py-12">
      <MsaDocument />
    </div>
  );
}
