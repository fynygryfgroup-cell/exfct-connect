/**
 * Branded email shell: inline CSS, table layout, Montserrat with a system fallback,
 * no bold or italics. Every template renders HTML and a plain-text twin from the same blocks.
 */
import { CONTRACTING_ENTITY, FONT_STACK, LEGAL_FOOTER, type EmailBrandKit } from "@/lib/email/brands";

export type EmailBlock =
  | { kind: "p"; text: string }
  | { kind: "h"; text: string }
  | { kind: "list"; items: string[]; ordered?: boolean }
  | { kind: "rows"; rows: [string, string][] }
  | { kind: "button"; label: string; href: string }
  | { kind: "note"; text: string };

export interface EmailContent {
  subject: string;
  preheader: string;
  title: string;
  blocks: EmailBlock[];
}

export interface RenderedEmail {
  subject: string;
  html: string;
  text: string;
}

export function escapeHtml(v: string): string {
  return v.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

/** Only https links (and mailto) are emitted; anything else renders as plain text. */
export function safeHref(v: string): string | null {
  try {
    const u = new URL(v);
    return u.protocol === "https:" || u.protocol === "mailto:" ? u.toString() : null;
  } catch {
    return null;
  }
}

function blockHtml(b: EmailBlock, k: EmailBrandKit): string {
  const c = k.palette;
  const body = `font-family:${FONT_STACK};font-weight:300;font-size:15px;line-height:1.6;color:${c.ink};margin:0 0 16px 0;`;
  switch (b.kind) {
    case "h":
      return `<h2 style="font-family:${FONT_STACK};font-weight:200;font-size:16px;letter-spacing:3px;text-transform:uppercase;color:${c.ink};margin:28px 0 12px 0;border-bottom:1px solid ${c.accent};padding-bottom:6px;">${escapeHtml(b.text)}</h2>`;
    case "p":
      return `<p style="${body}">${escapeHtml(b.text)}</p>`;
    case "note":
      return `<p style="${body}font-size:12px;color:${c.muted};">${escapeHtml(b.text)}</p>`;
    case "list": {
      const tag = b.ordered ? "ol" : "ul";
      return `<${tag} style="${body}padding-left:22px;">${b.items.map((i) => `<li style="margin:0 0 6px 0;">${escapeHtml(i)}</li>`).join("")}</${tag}>`;
    }
    case "rows":
      return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;margin:0 0 16px 0;">${b.rows
        .map(([label, value]) => `<tr><td style="font-family:${FONT_STACK};font-weight:400;font-size:11px;letter-spacing:1.5px;text-transform:uppercase;color:${c.onStructure};background:${c.structure};padding:8px 10px;width:38%;border-bottom:1px solid ${c.accent};">${escapeHtml(label)}</td><td style="font-family:${FONT_STACK};font-weight:300;font-size:14px;color:${c.ink};padding:8px 10px;border-bottom:1px solid ${c.accent};">${escapeHtml(value)}</td></tr>`)
        .join("")}</table>`;
    case "button": {
      const href = safeHref(b.href);
      if (!href) return `<p style="${body}">${escapeHtml(b.label)}: ${escapeHtml(b.href)}</p>`;
      return `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:8px 0 20px 0;"><tr><td style="background:${c.accent};"><a href="${escapeHtml(href)}" style="display:inline-block;font-family:${FONT_STACK};font-weight:400;font-size:12px;letter-spacing:2px;text-transform:uppercase;color:${c.onAccent};text-decoration:none;padding:12px 22px;">${escapeHtml(b.label)}</a></td></tr></table>`;
    }
  }
}

function blockText(b: EmailBlock): string {
  switch (b.kind) {
    case "h":
      return `\n${b.text.toUpperCase()}\n${"-".repeat(Math.min(b.text.length, 60))}`;
    case "p":
    case "note":
      return b.text;
    case "list":
      return b.items.map((i, n) => `${b.ordered ? `${n + 1}.` : "-"} ${i}`).join("\n");
    case "rows":
      return b.rows.map(([l, v]) => `${l.toUpperCase()}: ${v}`).join("\n");
    case "button":
      return `${b.label.toUpperCase()}: ${b.href}`;
  }
}

export function renderLayout(k: EmailBrandKit, content: EmailContent, tracking: string): RenderedEmail {
  const c = k.palette;
  const small = `font-family:${FONT_STACK};font-weight:300;font-size:11px;line-height:1.5;color:${c.muted};margin:0;`;
  const footer = [CONTRACTING_ENTITY, LEGAL_FOOTER, ...(k.standIn ? [k.standIn] : [])];
  const html = `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="x-fyn-tracking" content="${escapeHtml(tracking)}"><title>${escapeHtml(content.subject)}</title></head>
<body style="margin:0;padding:0;background:${c.ground};">
<div style="display:none;max-height:0;overflow:hidden;">${escapeHtml(content.preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${c.ground};"><tr><td align="center" style="padding:24px 12px;">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:#FFFFFF;border:1px solid ${c.structure};">
<tr><td style="padding:10px 32px 0 32px;"><p style="${small}font-size:9px;letter-spacing:0.5px;">${escapeHtml(tracking)}</p></td></tr>
<tr><td style="background:${c.primary};padding:18px 32px;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
${k.wordmark ? `<td><img src="${escapeHtml(k.wordmark.src)}" width="${k.wordmark.width}" height="${k.wordmark.height}" alt="${escapeHtml(k.wordmark.alt)}" style="display:block;border:0;"></td>` : `<td style="font-family:${FONT_STACK};font-weight:200;font-size:18px;letter-spacing:5px;text-transform:uppercase;color:${c.onStructure};">${escapeHtml(k.display)}</td>`}
<td align="right"><img src="${escapeHtml(k.sigil.src)}" width="${k.sigil.width}" height="${k.sigil.height}" alt="${escapeHtml(k.sigil.alt)}" style="display:block;border:0;"></td>
</tr></table></td></tr>
<tr><td style="padding:28px 32px 8px 32px;">
<h1 style="font-family:${FONT_STACK};font-weight:100;font-size:24px;letter-spacing:5px;text-transform:uppercase;color:${c.ink};margin:0 0 20px 0;">${escapeHtml(content.title)}</h1>
${content.blocks.map((b) => blockHtml(b, k)).join("\n")}
</td></tr>
<tr><td style="padding:16px 32px 24px 32px;border-top:1px solid ${c.accent};">
${footer.map((l) => `<p style="${small}">${escapeHtml(l)}</p>`).join("\n")}
<p style="${small}"><a href="https://${escapeHtml(k.site)}" style="color:${c.muted};text-decoration:none;letter-spacing:1.5px;text-transform:uppercase;">${escapeHtml(k.site)}</a></p>
</td></tr></table></td></tr></table></body></html>`;
  const text = [
    tracking,
    "",
    k.display,
    "",
    content.title.toUpperCase(),
    "",
    ...content.blocks.map(blockText).flatMap((t) => [t, ""]),
    "--",
    ...footer,
    k.site,
  ].join("\n");
  return { subject: content.subject, html, text };
}
