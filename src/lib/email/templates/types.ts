import type { EmailBrandKit } from "@/lib/email/brands";
import type { EmailContent } from "@/lib/email/layout";

export interface MergeField {
  name: string;
  required: boolean;
  description: string;
}

export type Fields = Readonly<Record<string, string>>;

export interface EmailTemplate {
  id: string;
  title: string;
  description: string;
  /** Who sends it and when. */
  trigger: string;
  fields: MergeField[];
  /** Day offsets for sequenced templates (n8n schedules each step and passes `step`). */
  sequence?: { step: number; day: number }[];
  build(f: Fields, k: EmailBrandKit): EmailContent;
}

export const field = (name: string, description: string, required = false): MergeField => ({ name, required, description });
/** Field value or a fallback; templates never print an empty merge token. */
export const val = (f: Fields, name: string, fallback = "") => (f[name] ?? "").trim() || fallback;
export const greet = (f: Fields) => `Hello ${val(f, "contact-name", "there")},`;
