import { field, greet, val, type EmailTemplate } from "@/lib/email/templates/types";

/** Sandbox sign-up: the link activates the 10-day tenant and shows its key once. */
export const SANDBOX_VERIFY: EmailTemplate = {
  id: "sandbox-verify",
  title: "EXFCT: activate 10-day sandbox",
  description: "Corporate-email verification for the 10-Day Isolated Sandbox; opening the link creates the tenant and shows its key once.",
  trigger: "Connect /sandbox sign-up form",
  fields: [
    field("contact-name", "Requester's name"),
    field("company", "Company name", true),
    field("activate-link", "One-time activation link (https)", true),
  ],
  build: (f) => ({
    subject: "ACTIVATE YOUR 10-DAY SANDBOX",
    preheader: "Activate your isolated sandbox. The link works once.",
    title: "Activate your sandbox",
    blocks: [
      { kind: "p", text: greet(f) },
      { kind: "p", text: `Activate the 10-Day Isolated Sandbox for ${val(f, "company")}. It runs for 240 hours from activation, then stays read-only for 24 hours before it is purged.` },
      { kind: "button", label: "Activate the sandbox", href: val(f, "activate-link") },
      { kind: "note", text: "The link works once and expires in 24 hours. Opening it shows your Clearance key once, so keep it somewhere safe. Each company domain gets one sandbox." },
      { kind: "p", text: "If you did not ask for a sandbox, ignore this email." },
    ],
  }),
};
