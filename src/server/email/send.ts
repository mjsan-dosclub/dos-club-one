// Sends one email through AWS SES over SMTP (DC-157). Every communication of the app goes through this one function.
// Settings come from the owner's environment: SES_SMTP_USER, SES_SMTP_PASS, SES_FROM_EMAIL (required); SES_FROM_NAME, SES_SMTP_HOST,
// SES_SMTP_PORT, SES_CONFIGURATION_SET (optional). Default host is the ap-south-1 SMTP endpoint, port 587 with STARTTLS.
// Error results carry only a reason and a status: never the SMTP user or password, the server's reply text or the recipient,
// so nothing personal or secret can reach a log (CLAUDE.md §6). An address that bounced for good, or reported us as spam, is
// never sent to again (email_suppressions), which keeps the bounce and complaint rates low.
import nodemailer from "nodemailer";

export const SES_DEFAULT_HOST = "email-smtp.ap-south-1.amazonaws.com";

export type EmailEnv = { SES_SMTP_HOST?: string; SES_SMTP_PORT?: string; SES_SMTP_USER?: string; SES_SMTP_PASS?: string; SES_FROM_EMAIL?: string; SES_FROM_NAME?: string; SES_CONFIGURATION_SET?: string };
export type EmailMessage = { to: { email: string; name?: string }; subject: string; text: string; html: string; idempotencyKey?: string; headers?: Record<string, string>; bulk?: boolean };
export type Provider = "ses";
export type SendResult =
  | { ok: true; provider: Provider; id: string }
  | { ok: false; provider?: Provider; reason: "not_configured" | "invalid_message" | "rejected" | "rate_limited" | "unavailable" | "suppressed"; status?: number };
export type Transport = { sendMail(o: { from: string; to: string; subject: string; text: string; html: string; headers?: Record<string, string> }): Promise<{ response?: string; messageId?: string }> };
export type EmailDeps = { env?: EmailEnv; transport?: Transport; suppressed?: (email: string, bulk: boolean) => Promise<boolean> };

const hasBreak = (s: string) => /[\r\n]/.test(s);
const looksLikeEmail = (s: string) => /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/.test(s);
const displayAddress = (name: string | undefined, email: string) => (!name ? email : /^[\w .'-]+$/.test(name) ? `${name} <${email}>` : `"${name.replace(/["\\]/g, "")}" <${email}>`);

/** A bounce or complaint blocks every email. An UNSUBSCRIBE from invitations blocks only bulk invitation email (DC-231), never a receipt or a reminder. */
async function isSuppressed(email: string, bulk: boolean): Promise<boolean> {
  const [{ db }, { normaliseEmail }] = await Promise.all([import("@/lib/db"), import("@/server/identity/resolve")]);
  const row = await db.emailSuppression.findUnique({ where: { emailKey: normaliseEmail(email) }, select: { reason: true } });
  return row !== null && (bulk || row.reason !== "UNSUBSCRIBE");
}

/** SES answers "250 Ok <message id>"; that id is what its bounce notification carries. */
export const sesMessageId = (response: string | undefined): string | null => /\bOk\s+([A-Za-z0-9._-]{8,})/i.exec(response ?? "")?.[1] ?? null;

function classify(e: unknown): { reason: "rejected" | "rate_limited" | "unavailable"; status?: number } {
  const code = typeof e === "object" && e && "responseCode" in e ? Number((e as { responseCode: unknown }).responseCode) : NaN;
  if (!Number.isFinite(code)) return { reason: "unavailable" };
  if (code === 454 || code === 421 || code === 450 || code === 451) return { reason: "rate_limited", status: code }; // SES throttling and temporary refusals
  return { reason: code >= 500 ? "rejected" : "unavailable", status: code };
}

export async function sendEmail(msg: EmailMessage, deps: EmailDeps = {}): Promise<SendResult> {
  const env = deps.env ?? (process.env as EmailEnv);
  const user = env.SES_SMTP_USER, pass = env.SES_SMTP_PASS, fromEmail = env.SES_FROM_EMAIL;
  if (!deps.transport && (!user || !pass)) return { ok: false, provider: "ses", reason: "not_configured" };
  if (!fromEmail) return { ok: false, provider: "ses", reason: "not_configured" };
  const fromName = env.SES_FROM_NAME;

  // Header injection guard: no line breaks anywhere an address or subject goes.
  if ([msg.to.email, msg.to.name ?? "", msg.subject, fromEmail, fromName ?? ""].some(hasBreak) || !looksLikeEmail(msg.to.email) || !looksLikeEmail(fromEmail)) return { ok: false, provider: "ses", reason: "invalid_message" };
  if (await (deps.suppressed ?? isSuppressed)(msg.to.email, !!msg.bulk)) return { ok: false, provider: "ses", reason: "suppressed" };

  const transport: Transport =
    deps.transport ??
    nodemailer.createTransport({ host: env.SES_SMTP_HOST || SES_DEFAULT_HOST, port: Number(env.SES_SMTP_PORT) || 587, secure: false, requireTLS: true, auth: { user: user!, pass: pass! }, connectionTimeout: 10_000, greetingTimeout: 10_000, socketTimeout: 20_000 });
  try {
    const info = await transport.sendMail({
      from: displayAddress(fromName, fromEmail),
      to: displayAddress(msg.to.name, msg.to.email),
      subject: msg.subject,
      text: msg.text,
      html: msg.html,
      ...(env.SES_CONFIGURATION_SET || msg.headers ? { headers: { ...(msg.headers ?? {}), ...(env.SES_CONFIGURATION_SET ? { "X-SES-CONFIGURATION-SET": env.SES_CONFIGURATION_SET } : {}) } } : {}),
    });
    // The server accepted the message, so it is sent. The id only lets a later bounce notice find the message; a reply without one (another SMTP server, or a different wording) must not turn a sent email into "not sent".
    return { ok: true, provider: "ses", id: sesMessageId(info.response) ?? info.messageId ?? "unknown" };
  } catch (e) {
    return { ok: false, provider: "ses", ...classify(e) };
  }
}
