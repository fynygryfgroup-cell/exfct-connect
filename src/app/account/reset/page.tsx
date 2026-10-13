"use client";

import { useRouter } from "next/navigation";
import { type FormEvent, useEffect, useState } from "react";
import { AccountFrame, Field, Note, Submit, errorText, postJson } from "@/components/account/AccountFrame";

/** Without a link token this asks for an email; with one (reset or invite) it sets the password. */
export default function ResetPage(): JSX.Element {
  const router = useRouter();
  const [token, setToken] = useState<string | null>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [requested, setRequested] = useState(false);

  useEffect(() => {
    const t = window.location.hash.slice(1);
    if (t) {
      setToken(t);
      window.history.replaceState(null, "", window.location.pathname);
    }
  }, []);

  async function submit(e: FormEvent): Promise<void> {
    e.preventDefault();
    setPending(true);
    setError(null);
    if (token) {
      const { status, data } = await postJson("/api/account/reset", { token, password });
      setPending(false);
      if (status === 200) router.replace("/portal");
      else setError(errorText(data.error as string | undefined));
      return;
    }
    await postJson("/api/account/reset-request", { email });
    setPending(false);
    setRequested(true);
  }

  if (requested) {
    return (
      <AccountFrame title="Check your email">
        <Note>If an account exists for that email, a reset link is on its way. It works once and expires in an hour.</Note>
      </AccountFrame>
    );
  }

  return (
    <AccountFrame title={token ? "Set your password" : "Reset your password"}>
      <form onSubmit={submit}>
        {token ? (
          <Field
            label="New password"
            name="password"
            type="password"
            autoComplete="new-password"
            value={password}
            onChange={setPassword}
            hint="At least 12 characters. You'll be signed out everywhere else."
          />
        ) : (
          <Field label="Company email" name="email" type="email" autoComplete="username" value={email} onChange={setEmail} />
        )}
        <Submit pending={pending}>{token ? "Save password" : "Send reset link"}</Submit>
      </form>
      {error ? <Note>{error}</Note> : null}
    </AccountFrame>
  );
}
