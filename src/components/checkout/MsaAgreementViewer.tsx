import type { RtfctConnectTierId } from "@/lib/rtfct-connect-tiers";
import { MsaDocument } from "@/components/legal/MsaDocument";

type MsaAgreementViewerProps = {
  selectedTierId: RtfctConnectTierId;
  bare?: boolean;
};

export function MsaAgreementViewer(props: MsaAgreementViewerProps): JSX.Element {
  if (props.bare) {
    return <MsaDocument bare selectedTierId={props.selectedTierId} />;
  }
  return <MsaDocument selectedTierId={props.selectedTierId} />;
}
