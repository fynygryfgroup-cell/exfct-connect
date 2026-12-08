import Link from "next/link";
import { headers } from "next/headers";
import { storefrontForHost } from "@/lib/storefront";

export const runtime = "edge";

export const metadata = { title: "Agreement signed" };

const NEXT_STEPS = [
  "Your invoice arrives by email within a few minutes from CIVITAS GROUP LLC. Terms are Net 30, by wire or ACH.",
  "Your EXFCT environment is provisioned automatically, in watch-only (AUDIT) mode.",
  "A one-time link to collect your Clearance API key arrives by email once provisioning completes. It works once and expires after 14 days.",
];

export default function SignedPage(): JSX.Element {
  const { brandName } = storefrontForHost(headers().get("host"));
  return (
    <main className="flex min-h-[70vh] w-full items-center justify-center bg-obsidian px-6 py-16 text-bone">
      <div className="w-full max-w-xl">
        <p className="text-xs uppercase tracking-institutional text-bone/50">{brandName} Connect</p>
        <h1 className="mt-3 text-3xl font-medium uppercase tracking-institutional">Agreement signed</h1>
        <p className="mt-4 text-sm leading-relaxed text-bone/80">
          Thank you. Your signed agreement is on file and a copy has been emailed to you.
        </p>
        <h2 className="mt-10 text-xs font-medium uppercase tracking-institutional text-bone/60">What happens next</h2>
        <ol className="mt-4 space-y-4">
          {NEXT_STEPS.map((step, i) => (
            <li key={step} className="flex gap-4 text-sm leading-relaxed text-bone/80">
              <span className="font-medium text-bone">{String(i + 1).padStart(2, "0")}</span>
              <span>{step}</span>
            </li>
          ))}
        </ol>
        <Link
          href="https://exfct.com"
          className="mt-12 inline-block border border-bone/30 px-6 py-3 text-xs uppercase tracking-institutional hover:border-bone"
        >
          Return to exfct.com
        </Link>
      </div>
    </main>
  );
}
