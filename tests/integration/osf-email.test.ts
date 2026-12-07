import { describe, it, expect, beforeEach, vi } from "vitest";
import { db } from "@/lib/db";
import { resetData } from "../helpers";
import { handleOsfBatch, handleOsfEmail, handleOsfStatus, readUnsubscribeToken, unsubscribe } from "@/server/osf-email";
import { hookSign } from "@/server/signed-hook";
import { sendEmail, type EmailMessage, type SendResult } from "@/server/email/send";
import type { RuntimeFlags } from "@/server/runtime-flags";

const KEY = "test-shared-hook-key";
const live: RuntimeFlags = { environment: "production", production: true, zoomTestAllowlist: [] };
const dev: RuntimeFlags = { environment: "development", production: false, zoomTestAllowlist: [] };
const sent: EmailMessage[] = [];
let fail: SendResult | null = null;
const mail = async (m: EmailMessage): Promise<SendResult> => { sent.push(m); return fail ?? { ok: true, provider: "ses", id: `ses-osf-${sent.length}-${m.idempotencyKey}` }; };
const deps = { mail, flags: live, origin: "https://one.example.test" };

const sign = (raw: string) => hookSign(KEY, raw);
const single = (b: object, o: { signature?: string | null; secret?: string | undefined; flags?: RuntimeFlags } = {}) => {
  const raw = JSON.stringify(b);
  return handleOsfEmail({ rawBody: raw, signature: o.signature === undefined ? sign(raw) : o.signature, secret: "secret" in o ? o.secret : KEY }, { ...deps, ...(o.flags ? { flags: o.flags } : {}) });
};
const batch = (b: object, signature?: string) => { const raw = JSON.stringify(b); return handleOsfBatch({ rawBody: raw, signature: signature ?? sign(raw), secret: KEY }, deps); };
const lounge = (over: Record<string, unknown> = {}) => ({ template: "osf_lounge_code", to: "osf-a@example.test", toName: "Asha", data: { code: "482913", episode: 42, expiresInMinutes: 10 }, idempotencyKey: "lounge-0001-aaaa", ...over });
const invite = (over: Record<string, unknown> = {}) => ({ template: "osf_outreach_invite", campaignId: "camp-1", subject: "Join Open Source Fridays", body: "First paragraph about the club.\n\nSecond paragraph with the link.", recipients: [{ to: "osf-b1@example.test", idempotencyKey: "inv-0001-b1" }, { to: "osf-b2@example.test", toName: "Bala", idempotencyKey: "inv-0001-b2" }], ...over });

beforeEach(async () => {
  await resetData();
  await db.osfEmail.deleteMany();
  await db.osfCampaign.deleteMany();
  await db.emailSuppression.deleteMany({ where: { emailKey: { startsWith: "osf-" } } });
  sent.length = 0; fail = null;
});

describe("email asked for by the OSF site (DC-231)", () => {
  it("OEM-01 refuses without the secret (503), with a bad or missing signature (401), an unknown template, a bad address or bad data (400); nothing is sent or stored", async () => {
    expect((await single(lounge(), { secret: undefined })).status).toBe(503);
    expect((await single(lounge(), { signature: "abc" })).status).toBe(401);
    expect((await single(lounge(), { signature: null })).status).toBe(401);
    for (const bad of [{ template: "free_form" }, { to: "nope" }, { data: { code: "12", episode: 42, expiresInMinutes: 10 } }, { data: {} }, { idempotencyKey: "x" }]) expect((await single(lounge(bad))).status).toBe(400);
    expect(sent).toHaveLength(0);
    expect(await db.osfEmail.count()).toBe(0);
  });

  it("OEM-02 a lounge code is sent once from One's own template; the same key again answers 202 with the same id and sends nothing; the address is not stored", async () => {
    const a = await single(lounge());
    expect(a.status).toBe(202);
    expect(sent).toHaveLength(1);
    expect(sent[0]!.subject).toBe("482913 is your code for the Episode 42 lounge");
    expect(sent[0]!.text).toContain("482913");
    expect(sent[0]!.to).toEqual({ email: "osf-a@example.test", name: "Asha" });
    const b = await single(lounge());
    expect(b).toEqual(a);
    expect(sent).toHaveLength(1);
    const row = await db.osfEmail.findUniqueOrThrow({ where: { idempotencyKey: "lounge-0001-aaaa" } });
    expect(row.status).toBe("SENT");
    expect(JSON.stringify(row)).not.toContain("example.test");
  });

  it("OEM-03 a suppressed address is 422; a failed send is 503 or 502 and can be sent again with the same key; the sender's reason is never returned", async () => {
    await db.emailSuppression.create({ data: { emailKey: "osf-a@example.test", reason: "BOUNCE" } });
    const handle = (b: object) => { const raw = JSON.stringify(b); return handleOsfEmail({ rawBody: raw, signature: sign(raw), secret: KEY }, { flags: live, origin: deps.origin, mail: (m) => sendEmail(m, { env: { SES_FROM_EMAIL: "from@example.test" }, transport: { sendMail: async () => { sent.push(m); return { response: "250 Ok abcdef123456" }; } } }) }); };
    expect(await handle(lounge())).toEqual({ status: 422, body: { ok: false, error: "suppressed" } });
    expect(sent).toHaveLength(0);
    fail = { ok: false, provider: "ses", reason: "not_configured" };
    const r1 = await single(lounge({ to: "osf-c@example.test", idempotencyKey: "lounge-0002-cccc" }));
    expect(r1).toEqual({ status: 503, body: { ok: false, error: "Could not send." } });
    fail = null;
    expect((await single(lounge({ to: "osf-c@example.test", idempotencyKey: "lounge-0002-cccc" }))).status).toBe(202);
    expect((await db.osfEmail.findUniqueOrThrow({ where: { idempotencyKey: "lounge-0002-cccc" } })).status).toBe("SENT");
  });

  it("OEM-04 the speaker pitch emails carry only the facts: the speaker gets the thank-you, the admin gets the alert with a link", async () => {
    expect((await single({ template: "osf_speaker_pitch_received", to: "osf-s@example.test", data: { name: "Ravi", pitchTitle: "Rust at scale" }, idempotencyKey: "pitch-0001-rcv" })).status).toBe(202);
    expect(sent[0]!.subject).toBe("Thank you for your speaker pitch | Open Source Fridays");
    expect(sent[0]!.text).toContain("Rust at scale");
    // OSF's approved wording in One's layout (DC-232): headline, optional Domain and Callback window rows, social links, footer lines
    expect(sent[0]!.html).not.toContain("CALLBACK WINDOW");
    expect((await single({ template: "osf_speaker_pitch_received", to: "osf-s@example.test", data: { name: "Ravi", pitchTitle: "Rust at scale", domainLabel: "Systems", callTime: "5 PM\u20138 PM" }, idempotencyKey: "pitch-0001-rc2" })).status).toBe(202);
    for (const part of ["A community\u2019s next step.", "Domain", "Systems", "Callback window", "5 PM\u20138 PM IST", "Reply to info@descienceosclub.com", "Good conversations keep going.", "github.com/descienceosclub", "Touchmark Descience Pvt Ltd.", "not a session confirmation", "privacy-policy"]) expect(sent[1]!.html).toContain(part);
    sent.pop();
    expect((await single({ template: "osf_speaker_pitch_alert", to: "osf-admin@example.test", data: { pitchTitle: "Rust at scale", speakerName: "Ravi", adminUrl: "https://osf.example.test/admin/pitch/1" }, idempotencyKey: "pitch-0001-alt" })).status).toBe(202);
    expect(sent[1]!.subject).toBe("New speaker pitch: Rust at scale");
    expect(sent[1]!.html).toContain("https://osf.example.test/admin/pitch/1");
    expect((await single({ template: "osf_speaker_pitch_alert", to: "osf-admin@example.test", data: { pitchTitle: "x", speakerName: "y", adminUrl: "javascript:alert(1)" }, idempotencyKey: "pitch-0001-bad" })).status).toBe(400);
  });

  it("OEM-05 off the live site nothing is sent to an address that is not on the test list, and the call still answers 202 so OSF does not retry", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    try {
      expect((await single(lounge(), { flags: dev })).status).toBe(202);
      expect(sent).toHaveLength(0);
      expect((await db.osfEmail.findUniqueOrThrow({ where: { idempotencyKey: "lounge-0001-aaaa" } })).status).toBe("SUPPRESSED");
      expect(warn.mock.calls.join(" ")).not.toContain("example.test");
    } finally { warn.mockRestore(); }
  });

  it("OEM-06 an invitation batch sends each recipient once with a one-click unsubscribe link; a repeat of a key is a duplicate; more than 50 recipients or a bad signature is refused; the status call reports each recipient", async () => {
    const r = await batch(invite());
    expect(r).toEqual({ status: 200, body: { ok: true, sent: 2, duplicate: 0, suppressed: 0, failed: 0 } });
    expect(sent).toHaveLength(2);
    expect(sent[0]!.headers!["List-Unsubscribe-Post"]).toBe("List-Unsubscribe=One-Click");
    expect(sent[0]!.headers!["List-Unsubscribe"]).toMatch(/^<https:\/\/one\.example\.test\/unsubscribe\?t=.+>$/);
    expect(sent[0]!.subject).toBe("Join Open Source Fridays");
    expect(sent[0]!.bulk).toBe(true);
    expect(sent[0]!.text).toContain("Second paragraph with the link.");
    expect((await batch(invite({ recipients: [{ to: "osf-b1@example.test", idempotencyKey: "inv-0001-b1" }, { to: "osf-b3@example.test", idempotencyKey: "inv-0001-b3" }] }))).body).toMatchObject({ sent: 1, duplicate: 1 });
    expect(await db.osfCampaign.count()).toBe(1);
    expect((await batch(invite(), "bad")).status).toBe(401);
    const many = Array.from({ length: 51 }, (_, i) => ({ to: `osf-m${i}@example.test`, idempotencyKey: `inv-many-${String(i).padStart(4, "0")}` }));
    expect((await batch(invite({ recipients: many }))).status).toBe(400);
    const st = await handleOsfStatus({ campaignId: "camp-1", cursor: null, signature: sign("camp-1"), secret: KEY });
    expect(st.status).toBe(200);
    expect(st.body.counts).toEqual({ SENT: 3 });
    expect((st.body.recipients as { idempotencyKey: string }[]).map((x) => x.idempotencyKey).sort()).toEqual(["inv-0001-b1", "inv-0001-b2", "inv-0001-b3"]);
    expect((await handleOsfStatus({ campaignId: "camp-1", cursor: null, signature: "bad", secret: KEY })).status).toBe(401);
  });

  it("OEM-07 unsubscribing stops later invitations but never a receipt or reminder; a bounce on file is kept; a forged token does nothing", async () => {
    await batch(invite());
    const url = sent[0]!.headers!["List-Unsubscribe"]!.slice(1, -1);
    const token = new URL(url).searchParams.get("t")!;
    expect(readUnsubscribeToken(KEY, token)).toMatchObject({ emailKey: "osf-b1@example.test" });
    expect(await unsubscribe(KEY, `${token}x`)).toBe(false);
    expect(await unsubscribe(KEY, "garbage")).toBe(false);
    expect(await db.emailSuppression.count({ where: { reason: "UNSUBSCRIBE" } })).toBe(0);
    expect(await unsubscribe(KEY, token)).toBe(true);
    expect(await unsubscribe(KEY, token)).toBe(true); // safe to repeat
    expect((await db.osfEmail.findUniqueOrThrow({ where: { idempotencyKey: "inv-0001-b1" } })).status).toBe("UNSUBSCRIBED");
    const real = (bulk: boolean) => sendEmail({ to: { email: "osf-b1@example.test" }, subject: "s", text: "t", html: "<p>t</p>", bulk }, { env: { SES_FROM_EMAIL: "from@example.test" }, transport: { sendMail: async () => ({ response: "250 Ok abcdef123456" }) } });
    expect(await real(true)).toEqual({ ok: false, provider: "ses", reason: "suppressed" });
    expect((await real(false)).ok).toBe(true); // a receipt or reminder still goes
    await db.emailSuppression.create({ data: { emailKey: "osf-b2@example.test", reason: "BOUNCE" } });
    const t2 = new URL(sent[1]!.headers!["List-Unsubscribe"]!.slice(1, -1)).searchParams.get("t")!;
    await unsubscribe(KEY, t2);
    expect((await db.emailSuppression.findUniqueOrThrow({ where: { emailKey: "osf-b2@example.test" } })).reason).toBe("BOUNCE");
  });

  it("OEM-08 the unsubscribe page shows a button on GET and only a POST with a valid token unsubscribes; a bad link says so", async () => {
    vi.stubEnv("JOINING_WEBHOOK_SECRET", KEY);
    try {
      const { GET, POST } = await import("@/app/unsubscribe/route");
      await batch(invite());
      const url = sent[0]!.headers!["List-Unsubscribe"]!.slice(1, -1);
      const got = await GET(new Request(url));
      expect(await got.text()).toContain('<form method="post"');
      expect(await db.emailSuppression.count({ where: { reason: "UNSUBSCRIBE" } })).toBe(0); // opening the link does nothing
      expect(await (await POST(new Request(`${url}x`, { method: "POST" }))).text()).toContain("This link is not valid");
      expect(await (await POST(new Request(url, { method: "POST", body: "List-Unsubscribe=One-Click" }))).text()).toContain("You are unsubscribed");
      expect(await db.emailSuppression.count({ where: { reason: "UNSUBSCRIBE" } })).toBe(1);
      expect((await GET(new Request(`https://one.example.test/unsubscribe?t="><script>`))).headers.get("content-type")).toContain("text/html");
    } finally { vi.unstubAllEnvs(); }
  });
});
