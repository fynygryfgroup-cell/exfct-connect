import { PageScaffold } from "@/components/PageScaffold";
import { pages } from "@/lib/site-map";

export default function Page(): JSX.Element {
  return <PageScaffold page={pages.paradigmStructuralEthics} />;
}
