import { notFound } from "next/navigation";
import {
  findProCrmTargetBySandboxHash,
  isSandboxExpired,
  parseGapAnalysisPayload,
  parseSandboxHash,
} from "@/lib/pro-crm-targets";
import { RiskIntelligenceTrapClient } from "./RiskIntelligenceTrapClient";

export const runtime = "edge";

export default async function RiskIntelligenceSandboxPage(props: {
  params: { hash: string };
}): Promise<JSX.Element> {
  const hash = parseSandboxHash(props.params.hash);
  if (!hash) notFound();

  const row = await findProCrmTargetBySandboxHash(hash);
  if (!row || row.status === "WIPED" || row.gap_analysis_payload == null) notFound();
  if (isSandboxExpired(row.expiration_date)) notFound();

  const gap = parseGapAnalysisPayload(row.gap_analysis_payload);
  if (!gap) notFound();

  return (
    <RiskIntelligenceTrapClient hash={hash} initialStatus={row.status} gap={gap} expirationIso={row.expiration_date} />
  );
}
