"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { type FormEvent, useState } from "react";
import { useBrandChrome } from "@/components/BrandChromeProvider";
import { AccountFrame, Field, Note, Submit, errorText, postJson } from "@/components/account/AccountFrame";

export default function SignupPage(): JSX.Element {
  const brand = useBrandChrome();
  const next = useSearchParams().get("next") ?? "/order";
  const [form, setForm] = useState({ company: "", name: "", email: "", password: "" });
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const set = (k: keyof typeof form) => (v: string) => setForm((f) => ({ ...f, [k]: v }));

  async function submit(e: FormEvent): Promise<void> {
    e.preventDefault();
    setPending(true);
    setError(null);
    const { status, data } = await postJson("/api/account/signup", { ...form, next });
    setPending(false);
    if (status === 201) setSentTo(form.email);
    else setError(errorText(data.error as string | undefined));
  }

  if (sentTo) {
    return (
      <AccountFrame title="Check your email">
        <Note>
          We sent a confirmation link to <span className="font-medium text-bone">{sentTo}</span>. Open it to finish creating your account
          and carry on with setup. It expires in 24 hours.
        </Note>
      </AccountFrame>
    );
  }

  return (
    <AccountFrame eyebrow={`${brand.name} Connect`} title="Create your account">
      <Note>This email and password are your login for {brand.name} Connect and the {brand.name} client portal.</Note>
      <form onSubmit={submit}>
        <Field label="Company" name="company" autoComplete="organization" value={form.company} onChange={set("company")} />
        <Field label="Your name" name="name" autoComplete="name" value={form.name} onChange={set("name")} />
        <Field label="Company email" name="email" type="email" autoComplete="email" value={form.email} onChange={set("email")} />
        <Field
          label="Password"
          name="password"
          type="password"
          autoComplete="new-password"
          value={form.password}
          onChange={set("password")}
          hint="At least 12 characters. A short phrase works well."
        />
        <Submit pending={pending}>Create account</Submit>
      </form>
      {error ? <Note>{error}</Note> : null}
      <Note>
        Already have an account?{" "}
        <Link className="underline" href={`/account/login?next=${encodeURIComponent(next)}`}>
          Sign in
        </Link>
      </Note>
    </AccountFrame>
  );
}
