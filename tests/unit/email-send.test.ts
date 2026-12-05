import { describe, it, expect, vi } from "vitest";

const created: Record<string, unknown>[] = [];
const sent: Record<string, unknown>[] = [];
let reply: () => Promise<{ response: string }> = async () => ({ response: "250 Ok 0100018abcdef-1234-5678-9abc-000000" });
vi.mock("nodemailer", () => ({ default: { createTransport: (o: Record<string, unknown>) => (created.push(o), { sendMail: async (m: Record<string, unknown>) => (sent.push(m), reply()) }) } }));

import { sendEmail, sesMessageId, SES_DEFAULT_HOST, type EmailEnv } from "../../src/server/email/send";

// Fake credentials built at run time so no secret-looking literal is committed (GRD-07).
const USER = `u${"x".repeat(12)}`;
const PASS = `p${"y".repeat(14)}`;
const env: EmailEnv = { SES_SMTP_USER: USER, SES_SMTP_PASS: PASS, SES_FROM_EMAIL: "no-reply@mail.example.test", SES_FROM_NAME: "Test Club - ONE" };
const msg = { to: { email: "student@example.test", name: "Student" }, subject: "Your seat", text: "Hello", html: "<p>Hello</p>" };
const open = { suppressed: async () => false };

describe("email module (AWS SES over SMTP; DC-157)", () => {
  it("SES-01 sends through SES SMTP: ap-south-1 host, port 587 with STARTTLS, login, from, to, subject, html and text; returns the SES message id", async () => {
    created.length = 0; sent.length = 0;
    const r = await sendEmail(msg, { env, ...open });
    expect(r).toEqual({ ok: true, provider: "ses", id: "0100018abcdef-1234-5678-9abc-000000" });
    expect(created[0]).toMatchObject({ host: SES_DEFAULT_HOST, port: 587, secure: false, requireTLS: true, auth: { user: USER, pass: PASS } });
    expect(SES_DEFAULT_HOST).toBe("email-smtp.ap-south-1.amazonaws.com");
    expect(sent[0]).toMatchObject({ from: "Test Club - ONE <no-reply@mail.example.test>", to: "Student <student@example.test>", subject: "Your seat", html: "<p>Hello</p>", text: "Hello" });
    expect(sesMessageId("250 Ok 0100018abcdef-1234-5678-9abc-000000")).toBe("0100018abcdef-1234-5678-9abc-000000");
    expect(sesMessageId("250 2.0.0 queued")).toBeNull();
  });

  it("SES-02 the host, port and configuration set can be set; the configuration set goes out as the SES header", async () => {
    created.length = 0; sent.length = 0;
    await sendEmail(msg, { env: { ...env, SES_SMTP_HOST: "smtp.example.test", SES_SMTP_PORT: "2587", SES_CONFIGURATION_SET: "one-mail" }, ...open });
    expect(created[0]).toMatchObject({ host: "smtp.example.test", port: 2587 });
    expect(sent[0]).toMatchObject({ headers: { "X-SES-CONFIGURATION-SET": "one-mail" } });
  });

  it("SES-03 a missing login or from address means 'not configured' and nothing is sent", async () => {
    sent.length = 0;
    for (const e of [{}, { ...env, SES_SMTP_PASS: undefined }, { ...env, SES_SMTP_USER: "" }, { ...env, SES_FROM_EMAIL: undefined }]) expect(await sendEmail(msg, { env: e, ...open })).toEqual({ ok: false, provider: "ses", reason: "not_configured" });
    expect(sent).toHaveLength(0);
  });

  it("SES-04 SMTP failures are classified: 454 throttled, other 4xx temporary, 5xx rejected, no reply unavailable", async () => {
    const fail = (responseCode?: number) => { reply = async () => { throw Object.assign(new Error("smtp said no"), responseCode === undefined ? {} : { responseCode }); }; };
    fail(454); expect(await sendEmail(msg, { env, ...open })).toEqual({ ok: false, provider: "ses", reason: "rate_limited", status: 454 });
    fail(554); expect(await sendEmail(msg, { env, ...open })).toEqual({ ok: false, provider: "ses", reason: "rejected", status: 554 });
    fail(535); expect(await sendEmail(msg, { env, ...open })).toEqual({ ok: false, provider: "ses", reason: "rejected", status: 535 });
    fail(undefined); expect(await sendEmail(msg, { env, ...open })).toEqual({ ok: false, provider: "ses", reason: "unavailable" });
    reply = async () => ({ response: "250 queued" }); expect(await sendEmail(msg, { env, ...open })).toMatchObject({ ok: true, id: "unknown" }); // accepted without an id in the reply: it is sent (the test email page said "Not sent" for a delivered email)
    reply = async () => ({ response: "250 2.0.0 OK 1765000000 abcdef12345 - gsmtp" }); expect(await sendEmail(msg, { env, ...open })).toMatchObject({ ok: true }); // another server's wording
    reply = async () => ({ response: "250 Ok 0100018abcdef-1234-5678-9abc-000000" });
  });

  it("SES-05 an error result never contains the SMTP login, the password or the recipient address (CLAUDE.md §6)", async () => {
    reply = async () => { throw Object.assign(new Error(`535 bad login ${USER} ${PASS} student@example.test`), { responseCode: 535 }); };
    const text = JSON.stringify(await sendEmail(msg, { env, ...open }));
    for (const secret of [USER, PASS, "student@example.test"]) expect(text).not.toContain(secret);
    reply = async () => ({ response: "250 Ok 0100018abcdef-1234-5678-9abc-000000" });
  });

  it("SES-06 an address or subject with a line break is refused before anything is sent (header injection)", async () => {
    sent.length = 0;
    for (const bad of [{ ...msg, to: { email: "a@example.test\nBcc: x@example.test" } }, { ...msg, subject: "Hi\r\nBcc: x@example.test" }, { ...msg, to: { email: "x@example.test", name: "N\nBcc" } }, { ...msg, to: { email: "not-an-email" } }])
      expect(await sendEmail(bad, { env, ...open })).toEqual({ ok: false, provider: "ses", reason: "invalid_message" });
    expect(sent).toHaveLength(0);
  });

  it("SES-07 an address that bounced for good or complained is never sent to", async () => {
    sent.length = 0;
    expect(await sendEmail(msg, { env, suppressed: async (e) => e === "student@example.test" })).toEqual({ ok: false, provider: "ses", reason: "suppressed" });
    expect(sent).toHaveLength(0);
  });
});
