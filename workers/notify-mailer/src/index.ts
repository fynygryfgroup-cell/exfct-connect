export interface Env {
  NOTIFY_WEBHOOK_SECRET?: string;
  RESEND_API_KEY?: string;
  NOTIFY_RECIPIENTS?: string;
}

const DEFAULT_RECIPIENTS = ["anthony@fynygryfgroup.com", "sales@rtfct.net"];
const RESEND_API_URL = "https://api.resend.com/emails";

type NotificationBody = Record<string, unknown>;

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

function bearerOk(request: Request, secret: string | undefined): boolean {
  const expected = secret?.trim();
  if (!expected) return false;
  const header = request.headers.get("authorization") ?? "";
  const provided = header.startsWith("Bearer ") ? header.slice(7).trim() : "";
  if (provided.length !== expected.length) return false;
  let diff = 0;
  for (let i = 0; i < expected.length; i++) diff |= provided.charCodeAt(i) ^ expected.charCodeAt(i);
  return diff === 0;
}

function stringField(body: NotificationBody, name: string): string {
  return typeof body[name] === "string" ? body[name] as string : "";
}

function amountField(body: NotificationBody): string {
  return typeof body.amount_cents === "number" && Number.isFinite(body.amount_cents)
    ? String(body.amount_cents)
    : "";
}

function htmlEscape(value: string): string {
  return value.replace(
    /[&<>"']/g,
    (character) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
      })[character] ?? character,
  );
}

function subjectPart(value: string): string {
  return value.replace(/[\r\n]+/g, " ").slice(0, 240);
}

function recipients(value: string | undefined): string[] {
  const configured = value
    ?.split(",")
    .map((recipient) => recipient.trim())
    .filter(Boolean);
  return configured?.length ? configured : DEFAULT_RECIPIENTS;
}

function redact(value: string, env: Env): string {
  return [env.NOTIFY_WEBHOOK_SECRET, env.RESEND_API_KEY]
    .flatMap((secret) => (secret ? [secret, secret.trim()] : []))
    .filter((secret): secret is string => Boolean(secret))
    .reduce((safe, secret) => safe.replaceAll(secret, "[redacted]"), value);
}

async function handleNotify(request: Request, env: Env): Promise<Response> {
  if (!bearerOk(request, env.NOTIFY_WEBHOOK_SECRET)) {
    return json({ ok: false, error: "unauthorized" }, 401);
  }

  let decoded: unknown;
  try {
    decoded = await request.json();
  } catch {
    return json({ ok: false, error: "invalid_json" }, 400);
  }

  const body = decoded && typeof decoded === "object" && !Array.isArray(decoded)
    ? decoded as NotificationBody
    : {};
  const event = stringField(body, "event");
  const dealId = stringField(body, "deal_id");
  const company = stringField(body, "company");
  const planCode = stringField(body, "plan_code");
  const planName = stringField(body, "plan_name");
  const amountUsd = stringField(body, "amount_usd");
  const amountCents = amountField(body);
  const contactEmail = stringField(body, "contact_email");
  const at = stringField(body, "at");

  const text = [
    "RTFCT Connect invoice notification",
    `Event: ${event}`,
    `Company: ${company}`,
    `Plan code: ${planCode}`,
    `Plan name: ${planName}`,
    `Amount: $${amountUsd}`,
    `Amount cents: ${amountCents}`,
    `Contact email: ${contactEmail}`,
    `Deal id: ${dealId}`,
    `Timestamp: ${at}`,
  ].join("\n");
  const htmlFields = [
    { label: "Event", value: event },
    { label: "Company", value: company },
    { label: "Plan code", value: planCode },
    { label: "Plan name", value: planName },
    { label: "Amount", value: `$${amountUsd}` },
    { label: "Amount cents", value: amountCents },
    { label: "Contact email", value: contactEmail },
    { label: "Deal id", value: dealId },
    { label: "Timestamp", value: at },
  ]
    .map(({ label, value }) => `<p><strong>${htmlEscape(label)}</strong>: ${htmlEscape(value)}</p>`)
    .join("");

  const payload = {
    from: "RTFCT Connect <notify@rtfct.net>",
    to: recipients(env.NOTIFY_RECIPIENTS),
    subject: `RTFCT — ${subjectPart(company)} — $${subjectPart(amountUsd)} — ${subjectPart(planName)}`,
    text,
    html: `<div>${htmlFields}</div>`,
  };

  try {
    const response = await fetch(RESEND_API_URL, {
      method: "POST",
      headers: {
        authorization: `Bearer ${env.RESEND_API_KEY ?? ""}`,
        "content-type": "application/json",
      },
      body: JSON.stringify(payload),
    });
    const responseText = await response.text();
    if (!response.ok) {
      console.error("resend_send_failed", response.status, redact(responseText.slice(0, 4000), env));
      return json({ ok: false, error: "send_failed" }, 502);
    }

    let responseBody: unknown;
    try {
      responseBody = JSON.parse(responseText);
    } catch {
      responseBody = {};
    }
    const messageId =
      responseBody && typeof responseBody === "object" && typeof (responseBody as { id?: unknown }).id === "string"
        ? (responseBody as { id: string }).id
        : "";
    return json({ ok: true, id: messageId }, 202);
  } catch (error) {
    const message = error instanceof Error ? error.message : "network_error";
    console.error("resend_send_failed", 0, redact(message, env));
    return json({ ok: false, error: "send_failed" }, 502);
  }
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    if (request.method === "GET" && url.pathname === "/health") return json({ ok: true });
    if (request.method === "POST" && url.pathname === "/notify") return handleNotify(request, env);
    return json({ ok: false, error: "method_not_allowed" }, 405);
  },
};
