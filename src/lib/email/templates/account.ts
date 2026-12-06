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

export const ACCOUNT_TEMPLATE = { verify_email: "account-verify", reset_password: "account-reset", invite: "account-invite" } as const;
