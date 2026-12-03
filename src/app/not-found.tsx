import Link from "next/link";

export const runtime = "edge";

export default function NotFound(): JSX.Element {
  return (
    <main className="flex min-h-[70vh] w-full items-center justify-center bg-obsidian px-6 py-16 text-bone">
      <div className="w-full max-w-md">
        <p className="text-xs uppercase tracking-institutional text-accent-slate">404</p>
        <h1 className="mt-3 text-3xl font-medium uppercase tracking-institutional">PAGE NOT FOUND</h1>
        <Link href="/" className="mt-8 inline-block text-xs uppercase tracking-institutional text-accent-gold">
          Go to the start
        </Link>
      </div>
    </main>
  );
}
