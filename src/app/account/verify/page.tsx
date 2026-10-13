"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { AccountFrame, Note, errorText, postJson } from "@/components/account/AccountFrame";

export default function VerifyPage(): JSX.Element {
  const router = useRouter();
  const next = useSearchParams().get("next") ?? "/checkout/select";
  const [error, setError] = useState<string | null>(null);
  const ran = useRef(false);

  useEffect(() => {
    if (ran.current) return;
    ran.current = true;
    const token = window.location.hash.slice(1);
    window.history.replaceState(null, "", window.location.pathname + window.location.search);
    void postJson("/api/account/verify", { token }).then(({ status, data }) => {
      if (status === 200) router.replace(next.startsWith("/") && !next.startsWith("//") ? next : "/checkout/select");
      else setError(errorText(data.error as string | undefined));
    });
  }, [next, router]);

  return (
    <AccountFrame title="Confirming your email">
      {error ? (
        <>
          <Note>{error}</Note>
          <Note>
            <Link className="underline" href="/account/login">
              Sign in
            </Link>{" "}
            and we&apos;ll send you a new link.
          </Note>
        </>
      ) : (
        <Note>One moment…</Note>
      )}
    </AccountFrame>
  );
}
