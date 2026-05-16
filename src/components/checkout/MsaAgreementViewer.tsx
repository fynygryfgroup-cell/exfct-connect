import type { RtfctConnectTierId } from "@/lib/rtfct-connect-tiers";
import { MsaDocument } from "@/components/legal/MsaDocument";

type MsaAgreementViewerProps = {
  selectedTierId: RtfctConnectTierId;
};

export function MsaAgreementViewer(props: MsaAgreementViewerProps): JSX.Element {
  return <MsaDocument selectedTierId={props.selectedTierId} />;
}
