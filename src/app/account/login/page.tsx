"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { type FormEvent, useState } from "react";
import { AccountFrame, Field, Note, Submit, errorText, postJson } from "@/components/account/AccountFrame";

export default function LoginPage(): JSX.Element {
  const router = useRouter();
  const next = useSearchParams().get("next") ?? "/checkout/select";
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: FormEvent): Promise<void> {
    e.preventDefault();
    setPending(true);
    setError(null);
    const { status, data } = await postJson("/api/account/login", { email, password });
    setPending(false);
    if (status === 200) router.replace(next.startsWith("/") && !next.startsWith("//") ? next : "/checkout/select");
    else setError(errorText(data.error as string | undefined));
  }

  return (
    <AccountFrame title="Sign in">
      <form onSubmit={submit}>
        <Field label="Company email" name="email" type="email" autoComplete="username" value={email} onChange={setEmail} />
        <Field label="Password" name="password" type="password" autoComplete="current-password" value={password} onChange={setPassword} />
        <Submit pending={pending}>Sign in</Submit>
      </form>
      {error ? <Note>{error}</Note> : null}
      <Note>
        <Link className="underline" href="/account/reset">
          Forgot your password?
        </Link>
        {" · "}
        <Link className="underline" href={`/account/signup?next=${encodeURIComponent(next)}`}>
          Create an account
        </Link>
      </Note>
    </AccountFrame>
  );
}
