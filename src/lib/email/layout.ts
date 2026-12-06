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
  | { kind: "note"; text: string }
  /** Key figure: framed oversized value with a spaced-caps label (layout families). */
  | { kind: "figure"; figure: string; label: string; text: string };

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

function blockHtml(b: EmailBlock, k: EmailBrandKit, n = 0): string {
  const c = k.palette;
  const body = `font-family:${FONT_STACK};font-weight:300;font-size:15px;line-height:1.6;color:${c.ink};margin:0 0 16px 0;`;
  if (c.layout) return layoutBlockHtml(b, k, body, n);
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
    case "figure":
      return `<p style="${body}">${escapeHtml(b.figure)} ${escapeHtml(b.label)}: ${escapeHtml(b.text)}</p>`;
  }
}

const caps = (size: number, color: string, spacing = 3) => `font-family:${FONT_STACK};font-weight:400;font-size:${size}px;letter-spacing:${spacing}px;text-transform:uppercase;color:${color};`;

/** Layout families: numbered accent eyebrows, open hairline rows, outline controls, key figures. */
function layoutBlockHtml(b: EmailBlock, k: EmailBrandKit, body: string, n: number): string {
  const c = k.palette;
  const editorial = c.layout === "editorial";
  const hairline = editorial ? c.structure : "#1A1A1A";
  switch (b.kind) {
    case "h":
      return `<p style="${caps(11, c.accent, 4)}margin:32px 0 12px 0;">${String(n).padStart(2, "0")}.&nbsp;&nbsp;${escapeHtml(b.text)}</p>`;
    case "p":
      return `<p style="${body}">${escapeHtml(b.text)}</p>`;
    case "note":
      return `<p style="${body}font-size:12px;color:${c.muted};">${escapeHtml(b.text)}</p>`;
    case "list": {
      const tag = b.ordered ? "ol" : "ul";
      return `<${tag} style="${body}padding-left:22px;">${b.items.map((i) => `<li style="margin:0 0 6px 0;">${escapeHtml(i)}</li>`).join("")}</${tag}>`;
    }
    case "rows": {
      const rows = b.rows
        .map(([label, value]) => `<tr><td style="${caps(10, c.ink, 2)}padding:10px 12px 10px 0;width:38%;border-bottom:1px solid ${hairline};">${escapeHtml(label)}</td><td style="font-family:${FONT_STACK};font-weight:300;font-size:14px;color:${c.ink};padding:10px 0;border-bottom:1px solid ${hairline};">${escapeHtml(value)}</td></tr>`)
        .join("");
      const table = `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;border-top:1px solid ${c.ink};">${rows}</table>`;
      return editorial
        ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 20px 0;"><tr><td style="background:#FFFFFF;border-radius:14px;padding:18px 20px;">${table}</td></tr></table>`
        : `<div style="margin:0 0 20px 0;">${table}</div>`;
    }
    case "button": {
      const href = safeHref(b.href);
      if (!href) return `<p style="${body}">${escapeHtml(b.label)}: ${escapeHtml(b.href)}</p>`;
      const frame = editorial
        ? `border:1px solid ${c.structure};border-radius:999px;`
        : `border:1px solid ${c.ink};border-left:3px solid ${c.accent};`;
      return `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:8px 0 20px 0;"><tr><td style="${frame}"><a href="${escapeHtml(href)}" style="display:inline-block;${caps(11, editorial ? c.structure : c.ink, 3)}text-decoration:none;padding:12px 26px;">${escapeHtml(b.label)}</a></td></tr></table>`;
    }
    case "figure": {
      const frame = editorial ? `border:10px solid ${c.accent};border-radius:14px;` : `border:10px solid ${c.structure};outline:1px solid ${c.accent};`;
      return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:8px 0 24px 0;"><tr>
<td width="170" style="width:170px;vertical-align:top;"><table role="presentation" width="170" cellpadding="0" cellspacing="0"><tr><td align="center" style="${frame}background:${c.page};padding:18px 8px 16px 8px;">
<p style="font-family:${FONT_STACK};font-weight:200;font-size:64px;line-height:1;color:${c.accent};margin:0;">${escapeHtml(b.figure)}</p>
<p style="${caps(8, c.ink, 2)}margin:10px 0 0 0;">${escapeHtml(b.label)}</p></td></tr></table></td>
<td style="vertical-align:middle;padding-left:22px;"><p style="${body}margin:0;border-top:1px solid ${c.accent};padding-top:10px;">${escapeHtml(b.text)}</p></td></tr></table>`;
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
    case "figure":
      return `[ ${b.figure} ${b.label.toUpperCase()} ] ${b.text}`;
  }
}

export function renderLayout(k: EmailBrandKit, content: EmailContent, tracking: string): RenderedEmail {
  const c = k.palette;
  if (c.layout) return { subject: content.subject, html: layoutHtml(k, content, tracking), text: layoutText(k, content, tracking) };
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

function layoutText(k: EmailBrandKit, content: EmailContent, tracking: string): string {
  const footer = [CONTRACTING_ENTITY, LEGAL_FOOTER, ...(k.standIn ? [k.standIn] : [])];
  let n = 0;
  const blocks = content.blocks.map((b) => (b.kind === "h" ? `\n${String(++n).padStart(2, "0")}. ${b.text.toUpperCase()}\n${"-".repeat(Math.min(b.text.length + 4, 60))}` : blockText(b)));
  return [tracking, "", k.display, "", content.title.toUpperCase(), "", ...blocks.flatMap((t) => [t, ""]), "--", ...footer, k.site].join("\n");
}

/**
 * Layout-family shell. graphic (EXFCT): Void hero with a gold eyebrow and thin warm-white
 * title, light body, Void footer band. editorial (CIVITAS): Horizon hero with the Copper
 * pill, Concourse body with white rounded cards, Horizon footer band.
 */
function layoutHtml(k: EmailBrandKit, content: EmailContent, tracking: string): string {
  const c = k.palette;
  const editorial = c.layout === "editorial";
  const footer = [CONTRACTING_ENTITY, LEGAL_FOOTER, ...(k.standIn ? [k.standIn] : [])];
  const onDark = `font-family:${FONT_STACK};font-weight:300;font-size:11px;line-height:1.5;color:${c.onStructure};margin:0;`;
  let n = 0;
  const blocks = content.blocks.map((b) => blockHtml(b, k, b.kind === "h" ? ++n : n)).join("\n");
  const pill = editorial
    ? `<td width="14" style="width:14px;vertical-align:top;"><div style="width:10px;height:96px;border-radius:5px;background:${c.accent};"></div></td>`
    : "";
  const hero = `<tr><td style="background:${c.structure};padding:22px 32px 34px 32px;${editorial ? "" : `border-bottom:1px solid ${c.accent};`}">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
<td style="${caps(11, editorial ? c.onStructure : c.accent, 5)}font-weight:300;">${escapeHtml(k.display)}</td>
<td align="right"><img src="${escapeHtml(k.sigil.src)}" width="${k.sigil.width}" height="${k.sigil.height}" alt="${escapeHtml(k.sigil.alt)}" style="display:block;border:0;"></td>
</tr></table>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:34px;"><tr>${pill}
<td style="vertical-align:middle;${editorial ? "padding-left:12px;" : ""}"><h1 style="font-family:${FONT_STACK};font-weight:100;font-size:34px;line-height:1.1;letter-spacing:3px;text-transform:uppercase;color:${c.onStructure};margin:0;">${escapeHtml(content.title)}</h1></td>
</tr></table></td></tr>`;
  return `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="x-fyn-tracking" content="${escapeHtml(tracking)}"><title>${escapeHtml(content.subject)}</title></head>
<body style="margin:0;padding:0;background:${c.page};">
<div style="display:none;max-height:0;overflow:hidden;">${escapeHtml(content.preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${c.page};"><tr><td align="center" style="padding:24px 12px;">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:${c.page};${editorial ? "border-radius:14px;overflow:hidden;" : `border:1px solid ${c.structure};`}">
<tr><td style="background:${c.structure};padding:10px 32px 0 32px;"><p style="${onDark}font-size:9px;letter-spacing:0.5px;color:${c.muted};">${escapeHtml(tracking)}</p></td></tr>
${hero}
<tr><td style="padding:30px 32px 12px 32px;">
${blocks}
</td></tr>
<tr><td style="background:${c.structure};padding:22px 32px 26px 32px;">
<p style="${caps(16, c.onStructure, 6)}font-weight:200;margin:0 0 14px 0;">${escapeHtml(k.display)}</p>
${footer.map((l) => `<p style="${onDark}">${escapeHtml(l)}</p>`).join("\n")}
<p style="${onDark}margin-top:6px;"><a href="https://${escapeHtml(k.site)}" style="color:${c.onStructure};text-decoration:none;letter-spacing:1.5px;text-transform:uppercase;">${escapeHtml(k.site)}</a></p>
</td></tr></table></td></tr></table></body></html>`;
}
