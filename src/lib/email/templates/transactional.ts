import { field, greet, val, type EmailTemplate } from "@/lib/email/templates/types";

/** A signing request: Connect delegated MSA review and DocuSeal engagement agreements. */
export const SIGNATURE_REQUEST: EmailTemplate = {
  id: "signature-request",
  title: "Signature request",
  description: "Asks a signatory to review and sign an agreement through a secure link.",
  trigger: "Connect signature route (MSA review); n8n CIVITAS-ENGAGEMENT for DocuSeal submissions",
  fields: [
    field("contact-name", "Signatory name"),
    field("company", "Client legal name", true),
    field("agreement", "Agreement title, e.g. Master Services Agreement", true),
    field("sign-url", "Secure signing link (https)", true),
    field("requester-name", "Who asked for the signature"),
    field("requester-email", "Requester email"),
    field("tier-name", "Plan or schedule"),
    field("message", "Note from the requester"),
  ],
  build: (f, k) => ({
    subject: `${k.display}: ${val(f, "agreement")} for ${val(f, "company")} is ready to sign`,
    preheader: "Review and sign through the secure link.",
    title: "Ready for signature",
    blocks: [
      { kind: "p", text: greet(f) },
      { kind: "p", text: `${val(f, "requester-name") ? `${val(f, "requester-name")} asked you to review and sign` : "Please review and sign"} the ${val(f, "agreement")} for ${val(f, "company")}.` },
      ...(val(f, "message") ? [{ kind: "note" as const, text: val(f, "message") }] : []),
      { kind: "rows", rows: [["Agreement", val(f, "agreement")], ["Company", val(f, "company")], ...(val(f, "tier-name") ? [["Plan", val(f, "tier-name")] as [string, string]] : [])] },
      { kind: "button", label: "Review and sign", href: val(f, "sign-url") },
      { kind: "note", text: `The link is personal to you. ${val(f, "requester-email") ? `Requested by ${val(f, "requester-email")}. ` : ""}Questions: reply to this email.` },
    ],
  }),
};

export const SIGNATURE_COMPLETED: EmailTemplate = {
  id: "signature-completed",
  title: "Agreement signed",
  description: "Confirms every party has signed and links the executed copy.",
  trigger: "n8n CIVITAS-ENGAGEMENT on DocuSeal submission.completed",
  fields: [
    field("contact-name", "Signatory name"),
    field("company", "Client legal name", true),
    field("agreement", "Agreement title", true),
    field("documents-url", "Executed copy (https)"),
    field("reference", "Engagement or deal id"),
  ],
  build: (f, k) => ({
    subject: `${k.display}: ${val(f, "agreement")} signed`,
    preheader: "Every party has signed. Your executed copy is attached to this record.",
    title: "Agreement signed",
    blocks: [
      { kind: "p", text: greet(f) },
      { kind: "p", text: `Every party has signed the ${val(f, "agreement")} for ${val(f, "company")}. Keep the executed copy for your records.` },
      ...(val(f, "reference") ? [{ kind: "rows" as const, rows: [["Reference", val(f, "reference")]] as [string, string][] }] : []),
      ...(val(f, "documents-url") ? [{ kind: "button" as const, label: "Download the executed copy", href: val(f, "documents-url") }] : []),
      { kind: "p", text: "We will be in touch with the next steps." },
    ],
  }),
};

export const WIRE_INTAKE: EmailTemplate = {
  id: "wire-intake",
  title: "Provisioning request received",
  description: "Confirms a wire-funded provisioning request; treasury follows with the invoice.",
  trigger: "Connect wire provisioning request",
  fields: [
    field("company", "Client legal name", true),
    field("request-id", "Provisioning request id", true),
    field("tier-name", "Plan"),
  ],
  build: (f, k) => ({
    subject: `${k.display}: provisioning request ${val(f, "request-id").slice(0, 8)} received`,
    preheader: "Treasury will follow with the invoice and wire instructions.",
    title: "Request received",
    blocks: [
      { kind: "p", text: "Your provisioning request is received. Treasury will follow with the formal invoice and wire instructions." },
      { kind: "rows", rows: [["Request", val(f, "request-id")], ["Company", val(f, "company")], ...(val(f, "tier-name") ? [["Plan", val(f, "tier-name")] as [string, string]] : [])] },
      { kind: "note", text: "This confirms intake only. Do not send funds until you receive the invoice and wire instructions." },
    ],
  }),
};

export const BRIEFING_FORWARD: EmailTemplate = {
  id: "briefing-forward",
  title: "Briefing shared by a colleague",
  description: "A colleague shared the briefing dossier.",
  trigger: "Connect briefing forward",
  fields: [
    field("requester-name", "Colleague who shared it", true),
    field("requester-email", "Colleague email"),
    field("briefing-url", "Briefing link (https)", true),
    field("message", "Their note"),
  ],
  build: (f, k) => ({
    subject: `${val(f, "requester-name")} shared the ${k.display} briefing with you`,
    preheader: "An AI compliance infrastructure briefing.",
    title: "Briefing shared with you",
    blocks: [
      { kind: "p", text: `${val(f, "requester-name")} asked you to review this ${k.display} AI compliance infrastructure briefing.` },
      ...(val(f, "message") ? [{ kind: "note" as const, text: val(f, "message") }] : []),
      { kind: "button", label: "Open the briefing", href: val(f, "briefing-url") },
      ...(val(f, "requester-email") ? [{ kind: "note" as const, text: `Shared by ${val(f, "requester-email")}.` }] : []),
    ],
  }),
};
