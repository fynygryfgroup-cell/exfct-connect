import { brandForHost, sendBrandedEmail } from "@/lib/email/send";
import { ACCOUNT_TEMPLATE } from "@/lib/email/templates/account";

export type AccountMailKind = "verify_email" | "reset_password" | "invite";

/** Branded account mail for the brand of the link's host, relayed by n8n through Stalwart. Links carry one-time tokens, so nothing here is logged. */
export async function sendAccountMail(input: {
  kind: AccountMailKind;
  to: string;
  name: string;
  company: string;
  link: string;
  expiresAt: string;
}): Promise<boolean> {
  let host = "";
  try {
    host = new URL(input.link).host;
  } catch {
    return false;
  }
  const r = await sendBrandedEmail({
    event: input.kind,
    to: input.to,
    template: ACCOUNT_TEMPLATE[input.kind],
    brand: brandForHost(host),
    fields: { "contact-name": input.name, company: input.company, link: input.link, "expires-at": new Date(input.expiresAt).toUTCString() },
  });
  return r === "sent";
}

export function compose(input: { kind: AccountMailKind; name: string; company: string; link: string; expiresAt: string }): {
  subject: string;
  text: string;
} {
  const until = new Date(input.expiresAt).toUTCString();
  const hello = `Hello ${input.name},`;
  const foot = "\n\nIf you did not expect this email, ignore it; nothing changes.\n\nRTFCT · CIVITAS GROUP LLC";
  if (input.kind === "verify_email") {
    return {
      subject: "RTFCT: confirm your email",
      text: `${hello}\n\nConfirm your email to finish creating the RTFCT account for ${input.company}:\n\n${input.link}\n\nThe link works once and expires ${until}.${foot}`,
    };
  }
  if (input.kind === "reset_password") {
    return {
      subject: "RTFCT: reset your password",
      text: `${hello}\n\nSet a new password for your RTFCT account:\n\n${input.link}\n\nThe link works once and expires ${until}. Every signed-in device is signed out when you use it.${foot}`,
    };
  }
  return {
    subject: `RTFCT: you're invited to ${input.company}`,
    text: `${hello}\n\nYou've been added to ${input.company} on RTFCT. Set your password to sign in:\n\n${input.link}\n\nThe link works once and expires ${until}.${foot}`,
  };
}
