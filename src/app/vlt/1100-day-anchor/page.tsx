import { PageScaffold } from "@/components/PageScaffold";
import { pages } from "@/lib/site-map";

export default function AnchorPage(): JSX.Element {
  return <PageScaffold page={pages.anchor} />;
}
