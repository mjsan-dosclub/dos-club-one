import { describe, it, expect, beforeEach } from "vitest";
import { db } from "@/lib/db";
import { makeAdmin, resetData } from "../helpers";
import { generateKeyPairSync, createSign } from "node:crypto";
import { deleteEmailTest, listEmailTests, listSuppressions, removeSuppression, sendTestEmail, TEST_SUBJECT, TEST_TEXT } from "@/server/email-suppressions";
import { handleSesHook } from "@/server/email/bounces";
import { snsStringToSign, type SnsMessage } from "@/server/email/sns";
import type { EmailMessage, SendResult } from "@/server/email/send";
import { sendEmail } from "@/server/email/send";
import type { SessionAdmin } from "@/server/auth/session";
import { HttpError } from "@/server/http";

const as = (a: { id: string; email: string; name: string }, role: SessionAdmin["role"]): SessionAdmin => ({ id: a.id, email: a.email, name: a.name, role, totpEnabled: true, canExport: false });
let sa: SessionAdmin;
const TOPIC = "arn:aws:sns:ap-south-1:123456789012:one-mail-events";
const CERT_URL = "https://sns.ap-south-1.amazonaws.com/cert.pem";
const { publicKey, privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
const PEM = publicKey.export({ type: "spki", format: "pem" }).toString();
async function signedNote(event: unknown) {
  const m: SnsMessage = { Type: "Notification", MessageId: "m", TopicArn: TOPIC, Message: JSON.stringify(event), Timestamp: "2026-12-05T10:00:00.000Z", SignatureVersion: "2", SigningCertURL: CERT_URL };
  const sg = createSign("RSA-SHA256"); sg.update(snsStringToSign(m)!, "utf8"); m.Signature = sg.sign(privateKey, "base64");
  return handleSesHook({ rawBody: JSON.stringify(m), topicArn: TOPIC, fetch: (async () => new Response(PEM)) as unknown as typeof fetch });
}
const add = (n: number, reason = "BOUNCE", bounceType: string | null = "Permanent", at = "2026-12-05T10:00:00Z") => db.emailSuppression.create({ data: { emailKey: `blocked${n}@example.test`, reason, bounceType, createdAt: new Date(at) } });

beforeEach(async () => {
  await resetData();
  await db.emailSuppression.deleteMany(); await db.emailTest.deleteMany();
  sa = as((await makeAdmin("SUPER_ADMIN")).admin, "SUPER_ADMIN");
});

describe("Blocked email list (DC-159)", () => {
  it("SUP-01 lists newest first with counts by reason; search and reason filter narrow it", async () => {
    await add(1, "BOUNCE", "Permanent", "2026-12-01T10:00:00Z"); await add(2, "COMPLAINT", "Complaint", "2026-12-03T10:00:00Z"); await add(3, "BOUNCE", "Undetermined", "2026-12-02T10:00:00Z");
    const all = await listSuppressions(sa);
    expect(all.rows.map((r) => r.email)).toEqual(["blocked2@example.test", "blocked3@example.test", "blocked1@example.test"]);
    expect(all.counts).toEqual({ all: 3, bounce: 2, complaint: 1 });
    expect((await listSuppressions(sa, { q: "BLOCKED3" })).rows.map((r) => r.email)).toEqual(["blocked3@example.test"]);
    expect((await listSuppressions(sa, { reason: "COMPLAINT" })).total).toBe(1);
    expect((await listSuppressions(sa, { n: 2 })).rows).toHaveLength(2);
    expect((await listSuppressions(sa, { n: 2 })).total).toBe(3);
  });

  it("SUP-02 only a Super Admin can see or change the list", async () => {
    const r = await add(1);
    for (const role of ["ADMIN", "VIEWER", "COLLEGE_ADMIN"] as const) {
      const other = as((await makeAdmin(role)).admin, role);
      await expect(listSuppressions(other)).rejects.toBeInstanceOf(HttpError);
      await expect(removeSuppression(other, r.id, {})).rejects.toBeInstanceOf(HttpError);
    }
    expect(await db.emailSuppression.count()).toBe(1);
  });

  it("SUP-03 removing an address lets email go to it again, logs who did it, and a second remove says it is gone", async () => {
    const r = await add(1);
    const calls: unknown[] = [];
    const transport = { sendMail: async (m: unknown) => (calls.push(m), { response: "250 Ok 0100018abcdef-1234-5678-9abc-000000" }) };
    const env = { SES_SMTP_USER: "user-x", SES_SMTP_PASS: "pass-y", SES_FROM_EMAIL: "no-reply@mail.example.test" };
    const msg = { to: { email: "Blocked1@example.test" }, subject: "Hi", text: "t", html: "<p>t</p>" };
    expect(await sendEmail(msg, { env, transport })).toMatchObject({ ok: false, reason: "suppressed" });
    await removeSuppression(sa, r.id, { ip: "127.0.0.1", userAgent: "test" });
    expect(await sendEmail(msg, { env, transport })).toMatchObject({ ok: true });
    expect(await db.auditLog.count({ where: { action: "email.unblock", actorId: sa.id, entityId: r.id } })).toBe(1);
    await expect(removeSuppression(sa, r.id, {})).rejects.toMatchObject({ status: 404 });
  });
});

describe("Email delivery test (DC-159)", () => {
  const ok = (id: string) => async (): Promise<SendResult> => ({ ok: true, provider: "ses", id });
  it("SUP-04 sends the fixed message to the receiver, records it as Sent, and a bad address or a failed send is shown with a plain reason", async () => {
    const sent: EmailMessage[] = [];
    const row = await sendTestEmail(sa, " Receiver@Example.test ", { mail: async (m) => (sent.push(m), { ok: true, provider: "ses", id: "ses-test-1" }) });
    expect(row).toMatchObject({ to: "receiver@example.test", status: "SENT" });
    expect(sent).toHaveLength(1);
    expect(sent[0]).toMatchObject({ to: { email: "receiver@example.test" }, subject: TEST_SUBJECT, text: TEST_TEXT });
    await expect(sendTestEmail(sa, "not-an-email", { mail: ok("x") })).rejects.toMatchObject({ status: 400 });
    const failed = await sendTestEmail(sa, "b@example.test", { mail: async () => ({ ok: false, reason: "suppressed" }) });
    expect(failed).toMatchObject({ status: "FAILED", detail: expect.stringContaining("no longer send") });
    expect((await listEmailTests(sa)).map((r) => r.status)).toEqual(["FAILED", "SENT"]);
  });

  it("SUP-05 the status follows SES: a Delivery notice makes it Delivered, a bounce or complaint makes it Bounced or Complaint", async () => {
    const a = await sendTestEmail(sa, "a@example.test", { mail: ok("ses-a") });
    const b = await sendTestEmail(sa, "b@example.test", { mail: ok("ses-b") });
    const c = await sendTestEmail(sa, "c@example.test", { mail: ok("ses-c") });
    const note = (ev: unknown) => signedNote(ev);
    await note({ notificationType: "Delivery", mail: { messageId: "ses-a" } });
    await note({ notificationType: "Bounce", mail: { messageId: "ses-b" }, bounce: { bounceType: "Permanent", bouncedRecipients: [{ emailAddress: "b@example.test" }] } });
    await note({ notificationType: "Complaint", mail: { messageId: "ses-c" }, complaint: { complainedRecipients: [{ emailAddress: "c@example.test" }] } });
    const by = Object.fromEntries((await listEmailTests(sa)).map((r) => [r.id, r.status]));
    expect([by[a.id], by[b.id], by[c.id]]).toEqual(["DELIVERED", "BOUNCED", "COMPLAINT"]);
  });

  it("SUP-06 only a Super Admin can send, and at most 10 an hour", async () => {
    await expect(sendTestEmail(as((await makeAdmin("ADMIN")).admin, "ADMIN"), "a@example.test", { mail: ok("x") })).rejects.toMatchObject({ status: 403 });
    for (let i = 0; i < 10; i++) await sendTestEmail(sa, `t${i}@example.test`, { mail: ok(`m-${i}`) });
    await expect(sendTestEmail(sa, "late@example.test", { mail: ok("m-late") })).rejects.toMatchObject({ status: 429 });
  });

  it("SUP-07 a Super Admin can delete a test record; it is logged; an unknown record is 404; a college or other admin cannot; the blocked list is untouched", async () => {
    const a = await sendTestEmail(sa, "a@example.test", { mail: ok("ses-del-a") });
    const b = await sendTestEmail(sa, "b@example.test", { mail: ok("ses-del-b") });
    await db.emailSuppression.create({ data: { emailKey: "a@example.test", reason: "BOUNCE", bounceType: "Permanent" } });
    await expect(deleteEmailTest(as((await makeAdmin("ADMIN")).admin, "ADMIN"), a.id, {})).rejects.toMatchObject({ status: 403 });
    await deleteEmailTest(sa, a.id, {});
    expect((await listEmailTests(sa)).map((r) => r.id)).toEqual([b.id]);
    await expect(deleteEmailTest(sa, a.id, {})).rejects.toMatchObject({ status: 404 });
    expect(await db.auditLog.count({ where: { action: "email.test.delete", entityId: a.id } })).toBe(1);
    expect(await db.emailSuppression.count({ where: { emailKey: "a@example.test" } })).toBe(1); // blocking is a separate thing and stays
  });
});
