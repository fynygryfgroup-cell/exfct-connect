import { field, greet, val, type EmailTemplate } from "@/lib/email/templates/types";

export const INQUIRY_ACK: EmailTemplate = {
  id: "inquiry-ack",
  title: "Inquiry acknowledgment",
  description: "Confirms an inquiry, sets out the discovery brief and links the booking page.",
  trigger: "n8n inquiry workflow, on a new site inquiry (POST /api/email/render)",
  fields: [
    field("contact-name", "Recipient first name", true),
    field("company", "Organisation name"),
    field("inquiry-topic", "What they asked about"),
    field("booking-url", "Discovery-call booking link (https); without it the principal replies to arrange the call"),
    field("discovery-brief-url", "Optional link to the discovery brief form"),
  ],
  build: (f, k) => ({
    subject: `${k.display}: we received your inquiry`,
    preheader: "Your discovery brief and a link to book the call.",
    title: "Inquiry received",
    blocks: [
      { kind: "p", text: greet(f) },
      { kind: "p", text: `Thank you for contacting ${k.display}${val(f, "inquiry-topic") ? ` about ${val(f, "inquiry-topic")}` : ""}. A principal reviews every inquiry and replies within two business days.` },
      { kind: "h", text: "Discovery brief" },
      { kind: "p", text: "The discovery call is 45 minutes. To use it well, please have ready:" },
      { kind: "list", items: [
        "The AI systems and agents in scope, and who owns each",
        "The regulations and jurisdictions you answer to",
        "Where records and personal data are held today",
        "Your decision timeline and who signs",
      ] },
      ...(val(f, "discovery-brief-url") ? [{ kind: "button" as const, label: "Complete the brief", href: val(f, "discovery-brief-url") }] : []),
      ...(val(f, "booking-url") ? [{ kind: "button" as const, label: "Book the discovery call", href: val(f, "booking-url") }] : []),
    ],
  }),
};
