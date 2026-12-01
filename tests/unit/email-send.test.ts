import { describe, it, expect } from "vitest";
import { sendEmail, type EmailEnv } from "../../src/server/email/send";

// Fake keys and addresses built at run time so no secret-looking literal is committed (GRD-07).
const KEY = `k${"x".repeat(12)}`;
const TOKEN = `t${"y".repeat(12)}`;
const env: EmailEnv = { RESEND_API_KEY: KEY, SENDER_API_TOKEN: TOKEN, SENDER_FROM_EMAIL: "no-reply@mail.example.test", SENDER_FROM_NAME: "Test Club - ONE" };
const msg = { to: { email: "student@example.test", name: "Student" }, subject: "Your seat", text: "Hello", html: "<p>Hello</p>" };

type Call = { url: string; init: RequestInit };
const fakeFetch = (status: number, body: unknown, calls: Call[] = []) =>
  (async (url: string, init: RequestInit) => {
    calls.push({ url, init });
    return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
  }) as unknown as typeof fetch;

describe("email module (Resend primary, Sender fallback; DC-017)", () => {
  it("EML01 Resend is the default: POST /emails with bearer key, from, to, subject, html and text; returns its id", async () => {
    const calls: Call[] = [];
    const r = await sendEmail(msg, { env, fetch: fakeFetch(200, { id: "abc-123" }, calls) });
    expect(r).toEqual({ ok: true, provider: "resend", id: "abc-123" });
    expect(calls).toHaveLength(1);
    expect(calls[0]!.url).toBe("https://api.resend.com/emails");
    const h = calls[0]!.init.headers as Record<string, string>;
    expect(h.Authorization).toBe(`Bearer ${KEY}`);
    const body = JSON.parse(String(calls[0]!.init.body));
    expect(body).toMatchObject({ from: "Test Club - ONE <no-reply@mail.example.test>", to: ["student@example.test"], subject: "Your seat", html: "<p>Hello</p>", text: "Hello" });
  });

  it("EML02 an idempotency key is sent so a retry cannot double-send", async () => {
    const calls: Call[] = [];
    await sendEmail({ ...msg, idempotencyKey: "invite-42" }, { env, fetch: fakeFetch(200, { id: "x" }, calls) });
    expect((calls[0]!.init.headers as Record<string, string>)["Idempotency-Key"]).toBe("invite-42");
  });

  it("EML03 EMAIL_PROVIDER=sender uses the Sender API: from and to objects, bearer token; returns its emailId", async () => {
    const calls: Call[] = [];
    const r = await sendEmail(msg, { env: { ...env, EMAIL_PROVIDER: "sender" }, fetch: fakeFetch(200, { success: true, emailId: "s-1" }, calls) });
    expect(r).toEqual({ ok: true, provider: "sender", id: "s-1" });
    expect(calls[0]!.url).toBe("https://api.sender.net/v2/message/send");
    expect((calls[0]!.init.headers as Record<string, string>).Authorization).toBe(`Bearer ${TOKEN}`);
    expect(JSON.parse(String(calls[0]!.init.body))).toMatchObject({ from: { email: "no-reply@mail.example.test", name: "Test Club - ONE" }, to: { email: "student@example.test", name: "Student" }, subject: "Your seat" });
  });

  it("EML04 a missing key or from address means 'not configured' and nothing is sent", async () => {
    const calls: Call[] = [];
    const f = fakeFetch(200, { id: "x" }, calls);
    expect(await sendEmail(msg, { env: { ...env, RESEND_API_KEY: undefined }, fetch: f })).toMatchObject({ ok: false, reason: "not_configured" });
    expect(await sendEmail(msg, { env: { ...env, SENDER_FROM_EMAIL: undefined }, fetch: f })).toMatchObject({ ok: false, reason: "not_configured" });
    expect(await sendEmail(msg, { env: { ...env, EMAIL_PROVIDER: "carrier-pigeon" }, fetch: f })).toMatchObject({ ok: false, reason: "not_configured" });
    expect(calls).toHaveLength(0);
  });

  it("EML05 failures are classified: 4xx rejected, 429 rate limited, 5xx and network errors unavailable", async () => {
    expect(await sendEmail(msg, { env, fetch: fakeFetch(403, { message: "domain not verified" }) })).toMatchObject({ ok: false, reason: "rejected", status: 403 });
    expect(await sendEmail(msg, { env, fetch: fakeFetch(422, {}) })).toMatchObject({ ok: false, reason: "rejected", status: 422 });
    expect(await sendEmail(msg, { env, fetch: fakeFetch(429, {}) })).toMatchObject({ ok: false, reason: "rate_limited", status: 429 });
    expect(await sendEmail(msg, { env, fetch: fakeFetch(503, {}) })).toMatchObject({ ok: false, reason: "unavailable", status: 503 });
    const boom = (async () => {
      throw new Error("socket hang up");
    }) as unknown as typeof fetch;
    expect(await sendEmail(msg, { env, fetch: boom })).toMatchObject({ ok: false, reason: "unavailable" });
  });

  it("EML06 an error result never contains the API key, the token or the recipient address (CLAUDE.md §6)", async () => {
    const results = [
      await sendEmail(msg, { env, fetch: fakeFetch(401, { message: `bad key ${KEY} for student@example.test` }) }),
      await sendEmail(msg, { env: { ...env, EMAIL_PROVIDER: "sender" }, fetch: fakeFetch(500, { message: `token ${TOKEN}` }) }),
    ];
    for (const r of results) {
      const text = JSON.stringify(r);
      expect(text).not.toContain(KEY);
      expect(text).not.toContain(TOKEN);
      expect(text).not.toContain("student@example.test");
    }
  });

  it("EML07 an address with a line break is refused before anything is sent (header injection)", async () => {
    const calls: Call[] = [];
    const r = await sendEmail({ ...msg, to: { email: "a@example.test\nBcc: evil@example.test" } }, { env, fetch: fakeFetch(200, { id: "x" }, calls) });
    expect(r).toMatchObject({ ok: false, reason: "invalid_message" });
    expect(await sendEmail({ ...msg, subject: "Hi\r\nBcc: x@example.test" }, { env, fetch: fakeFetch(200, { id: "x" }, calls) })).toMatchObject({ ok: false, reason: "invalid_message" });
    expect(calls).toHaveLength(0);
  });
});
