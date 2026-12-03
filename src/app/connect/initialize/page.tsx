import { redirect } from "next/navigation";

export const runtime = "edge";

type SearchParamsProp = {
  searchParams?: { [key: string]: string | string[] | undefined };
};

function buildQuery(searchParams: SearchParamsProp["searchParams"]): string {
  if (!searchParams) return "";
  const q = new URLSearchParams();
  for (const [key, raw] of Object.entries(searchParams)) {
    if (raw === undefined) continue;
    if (Array.isArray(raw)) for (const v of raw) q.append(key, v);
    else q.set(key, raw);
  }
  const serialized = q.toString();
  return serialized === "" ? "" : `?${serialized}`;
}

/** Legacy `/connect/initialize` entry kept for old Stripe return URLs and bookmarks; the funnel now ends at ACCESS. */
export default function ConnectInitializeRedirectPage(props: SearchParamsProp): never {
  redirect(`/access${buildQuery(props.searchParams)}`);
}
