import { field, greet, val, type EmailTemplate, type Fields } from "@/lib/email/templates/types";
import type { EmailBlock } from "@/lib/email/layout";

const FIELDS = [
  field("contact-name", "Recipient name", true),
  field("company", "Organisation the account belongs to", true),
  field("link", "One-time link (https)", true),
  field("expires-at", "When the link expires"),
];
const expiry = (f: Fields, extra = ""): EmailBlock => ({ kind: "note", text: `The link works once${val(f, "expires-at") ? ` and expires ${val(f, "expires-at")}` : ""}.${extra}` });
const ignore: EmailBlock = { kind: "p", text: "If you did not expect this email, ignore it; nothing changes." };

/** Client portal and Connect account mail; the token rides in the link fragment. */
export const ACCOUNT_VERIFY: EmailTemplate = {
  id: "account-verify",
  title: "Account: confirm email",
  description: "Confirms the email address on a new portal or Connect account.",
  trigger: "Portal and Connect account sign-up (verify_email)",
  fields: FIELDS,
  build: (f, k) => ({
    subject: `${k.display}: confirm your email`,
    preheader: `Finish creating your ${k.display} account.`,
    title: "Confirm your email",
    blocks: [
      { kind: "p", text: greet(f) },
      { kind: "p", text: `Confirm your email to finish creating the ${k.display} account for ${val(f, "company")}.` },
      { kind: "button", label: "Confirm your email", href: val(f, "link") },
      expiry(f),
      ignore,
    ],
  }),
};

export const ACCOUNT_RESET: EmailTemplate = {
  id: "account-reset",
  title: "Account: reset password",
  description: "Password reset link; using it signs out every device.",
  trigger: "Portal and Connect password reset (reset_password)",
  fields: FIELDS,
  build: (f, k) => ({
    subject: `${k.display}: reset your password`,
    preheader: "Set a new password. The link works once.",
    title: "Reset your password",
    blocks: [
      { kind: "p", text: greet(f) },
      { kind: "p", text: `Set a new password for your ${k.display} account at ${val(f, "company")}.` },
      { kind: "button", label: "Set a new password", href: val(f, "link") },
      expiry(f, " Every signed-in device is signed out when you use it."),
      ignore,
    ],
  }),
};

export const ACCOUNT_INVITE: EmailTemplate = {
  id: "account-invite",
  title: "Account: invitation",
  description: "Invitation to join an organisation's account; the link sets the password.",
  trigger: "Portal and Connect member invitation (invite)",
  fields: FIELDS,
  build: (f, k) => ({
    subject: `${k.display}: you're invited to ${val(f, "company")}`,
    preheader: `Set your password to join ${val(f, "company")}.`,
    title: "You're invited",
    blocks: [
      { kind: "p", text: greet(f) },
      { kind: "p", text: `You've been added to ${val(f, "company")} on ${k.display}. Set your password to sign in.` },
      { kind: "button", label: "Set your password", href: val(f, "link") },
      expiry(f),
      ignore,
    ],
  }),
};

/** Sent after a buyer arriving from Connect ACCESS skips email confirmation: says why, and how to sign in. */
export const ACCOUNT_READY: EmailTemplate = {
  id: "account-ready",
  title: "Account: ready (confirmed by signed agreement)",
  description: "Portal account created from Connect ACCESS; the signed agreement stood in for email confirmation.",
  trigger: "Portal sign-up from a Connect ACCESS link (account_ready)",
  fields: [
    field("contact-name", "Recipient name", true),
    field("company", "Organisation the account belongs to", true),
    field("link", "Portal sign-in page (https)", true),
  ],
  build: (f, k) => ({
    subject: `${k.display}: your portal account is ready`,
    preheader: `Your ${k.display} client portal login for ${val(f, "company")}.`,
    title: "Your account is ready",
    blocks: [
      { kind: "p", text: greet(f) },
      { kind: "p", text: `Your ${k.display} client portal account for ${val(f, "company")} is set up, and you're already signed in.` },
      {
        kind: "p",
        text: "We didn't ask you to confirm this email address. You came to the portal straight from your signed agreement, and signing it already confirmed it's you.",
      },
      { kind: "button", label: "Sign in to your portal", href: val(f, "link") },
      { kind: "note", text: "Sign in with this email address and the password you chose." },
      { kind: "p", text: "If you didn't create this account, reset the password from the sign-in page and tell your account team." },
    ],
  }),
};

export const ACCOUNT_TEMPLATE = {
  verify_email: "account-verify",
  reset_password: "account-reset",
  invite: "account-invite",
  account_ready: "account-ready",
} as const;
