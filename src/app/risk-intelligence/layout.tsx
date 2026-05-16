import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
  title: "Evidentiary disposition",
};

export default function RiskIntelligenceSegmentLayout(props: { children: ReactNode }): JSX.Element {
  return <>{props.children}</>;
}
