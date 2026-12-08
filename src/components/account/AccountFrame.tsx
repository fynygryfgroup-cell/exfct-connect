"use client";

import type { ReactNode } from "react";
import { useBrandChrome } from "@/components/BrandChromeProvider";

export const ERRORS: Record<string, string> = {
  corporate_email_required: "Use your company email. Its domain identifies your organization.",
  password_too_short: "Use at least 12 characters.",
  password_too_long: "Use at most 256 characters.",
  password_too_simple: "That password is too repetitive.",
  password_contains_email: "Don't use your email name in the password.",
  account_exists: "An account with this email already exists. Sign in instead.",
  org_exists: "Your organization already has an EXFCT account. Ask its admin to invite you.",
  wrong_email_or_password: "Wrong email or password.",
  locked_try_later: "Too many attempts. Try again in 15 minutes.",
  email_unverified: "Confirm your email first. We've sent you a new link.",
  link_used_or_expired: "This link has been used or has expired.",
  invalid_link: "This link is incomplete. Open it from the email again.",
  validation_failed: "Fill in every field.",
  forbidden: "Reload the page and try again.",
};

export function errorText(code: string | undefined): string {
  return (code && ERRORS[code]) || "Something went wrong. Try again.";
}

export async function postJson(path: string, body: unknown): Promise<{ status: number; data: Record<string, unknown> }> {
  try {
    const res = await fetch(path, {
      method: "POST",
      headers: { "content-type": "application/json" },
      credentials: "same-origin",
      body: JSON.stringify(body),
    });
    return { status: res.status, data: (await res.json().catch(() => ({}))) as Record<string, unknown> };
  } catch {
    return { status: 0, data: {} };
  }
}

export function AccountFrame(props: { eyebrow?: string; title: string; children: ReactNode }): JSX.Element {
  const brand = useBrandChrome();
  return (
    <main className="flex min-h-[70vh] w-full items-center justify-center bg-obsidian px-6 py-16 text-bone">
      <div className="w-full max-w-md">
        <p className="text-xs uppercase tracking-institutional text-bone/50">{props.eyebrow ?? `${brand.name} Account`}</p>
        <h1 className="mt-3 text-3xl font-medium uppercase tracking-institutional">{props.title}</h1>
        <div className="mt-8">{props.children}</div>
      </div>
    </main>
  );
}

export function Field(props: {
  label: string;
  name: string;
  type?: string;
  autoComplete?: string;
  value: string;
  onChange: (v: string) => void;
  hint?: string;
}): JSX.Element {
  return (
    <label className="mt-5 block">
      <span className="text-xs uppercase tracking-institutional text-bone/60">{props.label}</span>
      <input
        className="mt-2 w-full border border-bone/30 bg-transparent px-4 py-3 text-sm text-bone outline-none focus:border-bone"
        name={props.name}
        type={props.type ?? "text"}
        autoComplete={props.autoComplete}
        value={props.value}
        onChange={(e) => props.onChange(e.target.value)}
        required
      />
      {props.hint ? <span className="mt-1 block text-xs text-bone/50">{props.hint}</span> : null}
    </label>
  );
}

export function Submit(props: { pending: boolean; children: ReactNode }): JSX.Element {
  return (
    <button
      type="submit"
      disabled={props.pending}
      className="mt-8 w-full border border-bone/30 px-6 py-3 text-xs uppercase tracking-institutional hover:border-bone disabled:opacity-50"
    >
      {props.pending ? "Working…" : props.children}
    </button>
  );
}

export function Note(props: { children: ReactNode }): JSX.Element {
  return <p className="mt-6 text-sm leading-relaxed text-bone/80">{props.children}</p>;
}
