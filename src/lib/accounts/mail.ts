export type AccountMailKind = "verify_email" | "reset_password" | "invite";

/**
 * Connect writes the message; the n8n workflow behind RTFCT_ACCOUNT_WEBHOOK_URL only
 * relays it through Stalwart. Links carry one-time tokens, so nothing here is logged.
 */
export async function sendAccountMail(input: {
  kind: AccountMailKind;
  to: string;
  name: string;
  company: string;
  link: string;
  expiresAt: string;
}): Promise<boolean> {
  const url = process.env.RTFCT_ACCOUNT_WEBHOOK_URL?.trim();
  if (!url) return false;
  const secret = process.env.RTFCT_ACCESS_WEBHOOK_SECRET?.trim() || process.env.BEARER_TOKEN?.trim();
  const headers: Record<string, string> = { "content-type": "application/json" };
  if (secret) headers.authorization = `Bearer ${secret}`;
  const { subject, text } = compose(input);
  try {
    const res = await fetch(url, {
      method: "POST",
      headers,
      body: JSON.stringify({ event: input.kind, to: input.to, subject, text }),
    });
    await res.body?.cancel();
    return res.ok;
  } catch {
    return false;
  }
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
