// Sends one email through Resend (primary) or Sender.net (fallback), chosen by EMAIL_PROVIDER (default "resend"). DECISIONS DC-017.
// Plain `fetch`, no dependency. Error results carry only a reason and a status: never the key, the token, the body of the
// provider's reply or the recipient, so nothing personal or secret can reach a log (CLAUDE.md §6).
// The from address and name are the owner's SENDER_FROM_EMAIL and SENDER_FROM_NAME and serve both providers.

export type EmailEnv = { EMAIL_PROVIDER?: string; RESEND_API_KEY?: string; SENDER_API_TOKEN?: string; SENDER_FROM_EMAIL?: string; SENDER_FROM_NAME?: string };
export type EmailMessage = { to: { email: string; name?: string }; subject: string; text: string; html: string; idempotencyKey?: string };
export type Provider = "resend" | "sender";
export type SendResult =
  | { ok: true; provider: Provider; id: string }
  | { ok: false; provider?: Provider; reason: "not_configured" | "invalid_message" | "rejected" | "rate_limited" | "unavailable"; status?: number };
export type EmailDeps = { env?: EmailEnv; fetch?: typeof fetch };

const TIMEOUT_MS = 10_000;
const hasBreak = (s: string) => /[\r\n]/.test(s);
const looksLikeEmail = (s: string) => /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/.test(s);
const displayAddress = (name: string | undefined, email: string) => (!name ? email : /^[\w .'-]+$/.test(name) ? `${name} <${email}>` : `"${name.replace(/["\\]/g, "")}" <${email}>`);

function classify(status: number): { reason: "rejected" | "rate_limited" | "unavailable"; status: number } {
  return { reason: status === 429 ? "rate_limited" : status >= 400 && status < 500 ? "rejected" : "unavailable", status };
}

async function readJson(res: Response): Promise<Record<string, unknown>> {
  try {
    const v: unknown = await res.json();
    return v && typeof v === "object" ? (v as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

export async function sendEmail(msg: EmailMessage, deps: EmailDeps = {}): Promise<SendResult> {
  const env = deps.env ?? (process.env as EmailEnv);
  const doFetch = deps.fetch ?? fetch;
  const provider = (env.EMAIL_PROVIDER ?? "resend").trim().toLowerCase();
  if (provider !== "resend" && provider !== "sender") return { ok: false, reason: "not_configured" };
  const key = provider === "resend" ? env.RESEND_API_KEY : env.SENDER_API_TOKEN;
  const fromEmail = env.SENDER_FROM_EMAIL;
  if (!key || !fromEmail) return { ok: false, provider, reason: "not_configured" };
  const fromName = env.SENDER_FROM_NAME;

  // Header injection guard: no line breaks anywhere an address or subject goes.
  const fields = [msg.to.email, msg.to.name ?? "", msg.subject, fromEmail, fromName ?? ""];
  if (fields.some(hasBreak) || !looksLikeEmail(msg.to.email) || !looksLikeEmail(fromEmail) || msg.idempotencyKey?.match(/[\r\n]/)) return { ok: false, provider, reason: "invalid_message" };

  const headers: Record<string, string> = { Authorization: `Bearer ${key}`, "Content-Type": "application/json", Accept: "application/json" };
  let url: string;
  let body: unknown;
  if (provider === "resend") {
    url = "https://api.resend.com/emails";
    body = { from: displayAddress(fromName, fromEmail), to: [msg.to.email], subject: msg.subject, html: msg.html, text: msg.text };
    if (msg.idempotencyKey) headers["Idempotency-Key"] = msg.idempotencyKey;
  } else {
    url = "https://api.sender.net/v2/message/send";
    body = { from: { email: fromEmail, name: fromName ?? fromEmail }, to: msg.to.name ? { email: msg.to.email, name: msg.to.name } : { email: msg.to.email }, subject: msg.subject, html: msg.html, text: msg.text };
  }

  let res: Response;
  try {
    res = await doFetch(url, { method: "POST", headers, body: JSON.stringify(body), signal: AbortSignal.timeout(TIMEOUT_MS) });
  } catch {
    return { ok: false, provider, reason: "unavailable" };
  }
  if (!res.ok) return { ok: false, provider, ...classify(res.status) };
  const j = await readJson(res);
  const id = provider === "resend" ? j.id : j.emailId;
  return typeof id === "string" && id ? { ok: true, provider, id } : { ok: false, provider, reason: "unavailable", status: res.status };
}
