import { field, greet, val, type EmailTemplate } from "@/lib/email/templates/types";

/** Seven-day sequence: n8n sends step 1 on day 0, step 2 on day 3, step 3 on day 7, and stops when the item is done. */
export const NUDGE_SEQUENCE = [
  { step: 1, day: 0 },
  { step: 2, day: 3 },
  { step: 3, day: 7 },
];

const LEAD = ["A reminder", "Second reminder", "Final reminder"];

function nudge(id: string, title: string, what: string, action: string, trigger: string): EmailTemplate {
  return {
    id,
    title,
    description: `Seven-day nudge: ${what}.`,
    trigger,
    sequence: NUDGE_SEQUENCE,
    fields: [
      field("contact-name", "Recipient first name", true),
      field("item", "Document, milestone or plan the nudge is about", true),
      field("action-url", "Where to act (https)", true),
      field("step", "1, 2 or 3 (sequence step)", true),
      field("due-date", "Due or renewal date"),
    ],
    build: (f, k) => {
      const step = Math.min(Math.max(Number.parseInt(val(f, "step", "1"), 10) || 1, 1), 3);
      const lead = LEAD[step - 1] ?? "A reminder";
      return {
        subject: `${lead}: ${val(f, "item")}`,
        preheader: `${what.charAt(0).toUpperCase()}${what.slice(1)}${val(f, "due-date") ? `, due ${val(f, "due-date")}` : ""}.`,
        title,
        blocks: [
          { kind: "p", text: greet(f) },
          { kind: "p", text: `${lead}: ${val(f, "item")} is waiting on you${val(f, "due-date") ? ` (due ${val(f, "due-date")})` : ""}.` },
          ...(step === 3 ? [{ kind: "p" as const, text: `This is the last reminder in this sequence. ${k.display} will contact you directly if it remains open.` }] : []),
          { kind: "button", label: action, href: val(f, "action-url") },
        ],
      };
    },
  };
}

export const NUDGE_SIGNATURE = nudge("nudge-signature", "Signature pending", "a document is waiting for your signature", "Review and sign", "n8n schedule while a LibreSign request is open");
export const NUDGE_MILESTONE = nudge("nudge-milestone", "Milestone approval", "a delivered milestone is waiting for your approval", "Review the milestone", "n8n schedule while a SOW deliverable awaits acceptance");
export const NUDGE_RENEWAL = nudge("nudge-renewal", "Annual renewal", "your annual term renews soon", "Review your renewal", "n8n schedule from 30 days before an annual renewal");
