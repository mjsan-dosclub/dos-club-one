import { describe, it, expect, beforeEach, vi } from "vitest";
import { generateKeyPairSync, createSign } from "node:crypto";
import { db } from "@/lib/db";
import { resetData } from "../helpers";
import { handleSesHook } from "@/server/email/bounces";
import { snsStringToSign, verifySnsSignature, type SnsMessage } from "@/server/email/sns";
import { sendEmail } from "@/server/email/send";
import { normaliseEmail } from "@/server/identity/resolve";

const TOPIC = "arn:aws:sns:ap-south-1:123456789012:one-mail-events";
const CERT_URL = "https://sns.ap-south-1.amazonaws.com/SimpleNotificationService-test.pem";
const { publicKey, privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
const PEM = publicKey.export({ type: "spki", format: "pem" }).toString();
const fetchCert = (async (u: string) => (u === CERT_URL ? new Response(PEM) : new Response("", { status: 404 }))) as unknown as typeof fetch;

function sns(event: unknown, over: Partial<SnsMessage> = {}, version: "1" | "2" = "2"): string {
  const m: SnsMessage = { Type: "Notification", MessageId: "m-1", TopicArn: TOPIC, Message: JSON.stringify(event), Timestamp: "2026-12-05T10:00:00.000Z", SignatureVersion: version, SigningCertURL: CERT_URL, ...over };
  const s = createSign(version === "2" ? "RSA-SHA256" : "RSA-SHA1");
  s.update(snsStringToSign(m)!, "utf8");
  m.Signature = over.Signature ?? s.sign(privateKey, "base64");
  return JSON.stringify(m);
}
const bounce = (id: string, to: string, bounceType = "Permanent") => ({ notificationType: "Bounce", mail: { messageId: id }, bounce: { bounceType, bouncedRecipients: [{ emailAddress: to }] } });
const hook = (rawBody: string) => handleSesHook({ rawBody, topicArn: TOPIC, fetch: fetchCert });

let memberId: string;
beforeEach(async () => {
  await resetData();
  await db.emailSuppression.deleteMany(); await db.invite.deleteMany(); await db.identityLink.deleteMany(); await db.emailMessage.deleteMany(); await db.member.deleteMany();
  await db.chapter.deleteMany({ where: { kind: "COLLEGE" } });
  const ch = await db.chapter.create({ data: { name: "C", seats: 5, startsOn: new Date("2027-01-01"), endsOn: new Date("2027-12-31") } });
  memberId = (await db.member.create({ data: { name: "S One", email: "s1@example.test", emailKey: "s1@example.test", chapterId: ch.id } })).id;
  await db.emailMessage.create({ data: { provider: "ses", providerMessageId: "ses-msg-1", kind: "invite", memberId } });
});

describe("SES bounces and complaints through SNS (DC-157, OQ-111)", () => {
  it("SNB-01 the SNS signature is checked: v1 and v2 pass, a changed message or a wrong key fails", () => {
    for (const v of ["1", "2"] as const) {
      const m = JSON.parse(sns(bounce("x", "a@example.test"), {}, v)) as SnsMessage;
      expect(verifySnsSignature(m, PEM)).toBe(true);
      expect(verifySnsSignature({ ...m, Message: "{}" }, PEM)).toBe(false);
      expect(verifySnsSignature(m, generateKeyPairSync("rsa", { modulusLength: 2048 }).publicKey.export({ type: "spki", format: "pem" }).toString())).toBe(false);
    }
  });

  it("SNB-02 refused until the topic is set, for another topic, for a bad signature, and for a certificate not on amazonaws.com", async () => {
    const ok = sns(bounce("ses-msg-1", "s1@example.test"));
    expect((await handleSesHook({ rawBody: ok, topicArn: undefined, fetch: fetchCert })).status).toBe(503);
    expect((await hook(sns(bounce("ses-msg-1", "s1@example.test"), { TopicArn: "arn:aws:sns:ap-south-1:999999999999:other" }))).status).toBe(403);
    expect((await hook(sns(bounce("ses-msg-1", "s1@example.test"), { Signature: Buffer.from("nope").toString("base64") }))).status).toBe(401);
    for (const url of ["https://evil.example.test/cert.pem", "http://sns.ap-south-1.amazonaws.com/c.pem", "https://sns.ap-south-1.amazonaws.com.evil.test/c.pem"])
      expect((await hook(sns(bounce("ses-msg-1", "s1@example.test"), { SigningCertURL: url }))).status).toBe(401);
    expect(await db.emailSuppression.count()).toBe(0);
    expect((await db.emailMessage.findFirstOrThrow()).status).toBe("SENT");
  });

  it("SNB-03 a permanent bounce marks the invite Bounced and suppresses the address; repeating it changes nothing more", async () => {
    const body = sns(bounce("ses-msg-1", "S1@Example.test"));
    expect((await hook(body)).status).toBe(200);
    expect((await hook(body)).status).toBe(200);
    expect(await db.emailMessage.findFirstOrThrow()).toMatchObject({ status: "BOUNCED", bounceType: "Permanent" });
    expect(await db.emailSuppression.findMany()).toMatchObject([{ emailKey: normaliseEmail("s1@example.test"), reason: "BOUNCE", bounceType: "Permanent" }]);
    expect(await db.auditLog.count({ where: { action: "seat.invite_bounced", entityId: memberId } })).toBe(1);
  });

  it("SNB-04 a temporary bounce marks the invite Bounced but does not suppress the address", async () => {
    expect((await hook(sns(bounce("ses-msg-1", "s1@example.test", "Transient")))).status).toBe(200);
    expect((await db.emailMessage.findFirstOrThrow()).status).toBe("BOUNCED");
    expect(await db.emailSuppression.count()).toBe(0);
  });

  it("SNB-05 a complaint suppresses the address; an undetermined bounce is treated as permanent", async () => {
    await hook(sns({ notificationType: "Complaint", mail: { messageId: "ses-msg-1" }, complaint: { complainedRecipients: [{ emailAddress: "s1@example.test" }] } }));
    await hook(sns(bounce("unknown-id", "other@example.test", "Undetermined")));
    const rows = await db.emailSuppression.findMany({ orderBy: { emailKey: "asc" } });
    expect(rows.map((r) => [r.emailKey, r.reason])).toEqual([["other@example.test", "BOUNCE"], ["s1@example.test", "COMPLAINT"]]);
  });

  it("SNB-06 after a permanent bounce the real sender never sends to that address again", async () => {
    await hook(sns(bounce("ses-msg-1", "s1@example.test")));
    const calls: unknown[] = [];
    const transport = { sendMail: async (m: unknown) => (calls.push(m), { response: "250 Ok 0100018abcdef-1234-5678-9abc-000000" }) };
    const env = { SES_SMTP_USER: "user-x", SES_SMTP_PASS: "pass-y", SES_FROM_EMAIL: "no-reply@mail.example.test" };
    const msg = (to: string) => ({ to: { email: to }, subject: "Hi", text: "t", html: "<p>t</p>" });
    expect(await sendEmail(msg("S1@example.test"), { env, transport })).toMatchObject({ ok: false, reason: "suppressed" });
    expect(await sendEmail(msg("fresh@example.test"), { env, transport })).toMatchObject({ ok: true });
    expect(calls).toHaveLength(1);
  });

  it("SNB-07 the subscription confirmation is followed only to an SNS address; other notices and unknown events are acknowledged", async () => {
    const asked: string[] = [];
    const f = (async (u: string) => (asked.push(u), u === CERT_URL ? new Response(PEM) : new Response("ok"))) as unknown as typeof fetch;
    const conf = (url: string) => sns({}, { Type: "SubscriptionConfirmation", Token: "t", SubscribeURL: url, Message: "confirm" });
    expect((await handleSesHook({ rawBody: conf("https://sns.ap-south-1.amazonaws.com/?Action=ConfirmSubscription&Token=t"), topicArn: TOPIC, fetch: f })).status).toBe(200);
    expect(asked).toContain("https://sns.ap-south-1.amazonaws.com/?Action=ConfirmSubscription&Token=t");
    asked.length = 0;
    expect((await handleSesHook({ rawBody: conf("https://evil.example.test/confirm"), topicArn: TOPIC, fetch: f })).status).toBe(400);
    expect(asked).not.toContain("https://evil.example.test/confirm");
    expect((await hook(sns({ notificationType: "Delivery", mail: { messageId: "ses-msg-1" } }))).status).toBe(200);
    expect((await db.emailMessage.findFirstOrThrow()).status).toBe("SENT");
  });

  it("SNB-REM a bounce flags the renewal reminder that carries that message id, and only that one", async () => {
    const ch = await db.chapter.findFirstOrThrow({ where: { name: "C" } });
    await db.chapterNotice.createMany({ data: [{ chapterId: ch.id, termEnd: ch.endsOn, daysLeft: 30, providerMessageId: "ses-rem-1" }, { chapterId: ch.id, termEnd: ch.endsOn, daysLeft: 14, providerMessageId: "ses-rem-2" }] });
    expect((await hook(sns(bounce("ses-rem-1", "admin@example.test")))).status).toBe(200);
    const rows = await db.chapterNotice.findMany({ where: { chapterId: ch.id }, orderBy: { daysLeft: "desc" } });
    expect(rows.map((r) => r.bounced)).toEqual([true, false]);
  });

  it("SNB-OSF delivery, bounce and complaint notices move the status of email asked for by the OSF site (DC-231)", async () => {
    await db.osfEmail.deleteMany();
    for (const [k, id] of [["a", "ses-osf-a"], ["b", "ses-osf-b"], ["c", "ses-osf-c"]] as const) await db.osfEmail.create({ data: { idempotencyKey: `osf-key-000${k}`, template: "osf_lounge_code", status: "SENT", providerMessageId: id } });
    await hook(sns({ notificationType: "Delivery", mail: { messageId: "ses-osf-a" } }));
    await hook(sns(bounce("ses-osf-b", "x1@example.test")));
    await hook(sns({ notificationType: "Complaint", mail: { messageId: "ses-osf-c" }, complaint: { complainedRecipients: [{ emailAddress: "x2@example.test" }] } }));
    const st = async (k: string) => (await db.osfEmail.findUniqueOrThrow({ where: { idempotencyKey: `osf-key-000${k}` } })).status;
    expect([await st("a"), await st("b"), await st("c")]).toEqual(["DELIVERED", "BOUNCED", "COMPLAINED"]);
    await hook(sns({ notificationType: "Delivery", mail: { messageId: "ses-osf-b" } }));
    expect(await st("b")).toBe("BOUNCED"); // a later Delivery does not undo a bounce
    await db.osfEmail.deleteMany();
  });

  it("SNB-LOG every refused SES notice leaves one log line with the reason, never the topic, the address or the message; an accepted notice leaves one line with its type and how many emails it matched", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const info = vi.spyOn(console, "info").mockImplementation(() => {});
    try {
      const ok = sns(bounce("ses-msg-1", "s1@example.test"));
      await handleSesHook({ rawBody: ok, topicArn: undefined, fetch: fetchCert });
      await hook(sns(bounce("ses-msg-1", "s1@example.test"), { TopicArn: "arn:aws:sns:ap-south-1:999999999999:other" }));
      await hook(sns(bounce("ses-msg-1", "s1@example.test"), { Signature: Buffer.from("nope").toString("base64") }));
      await hook("not json");
      expect(warn.mock.calls.map((c) => c.join(" "))).toEqual([
        "ses notice refused (503): SES_SNS_TOPIC_ARN is not set",
        "ses notice refused (403): the notice is from another topic than SES_SNS_TOPIC_ARN",
        "ses notice refused (401): the signature did not check out",
        "ses notice refused (400): the body is not JSON",
      ]);
      await hook(sns(bounce("ses-msg-1", "s1@example.test")));
      await hook(sns({ notificationType: "Delivery", mail: { messageId: "nobody-has-this" } }));
      expect(info.mock.calls.map((c) => c.join(" "))).toEqual(["ses notice accepted: Bounce", "ses notice accepted: Delivery, no waiting test or OSF email matched"]);
      const all = [...warn.mock.calls, ...info.mock.calls].join(" ");
      for (const secret of ["123456789012", "999999999999", "s1@example.test", "ses-msg-1"]) expect(all).not.toContain(secret);
    } finally { warn.mockRestore(); info.mockRestore(); }
  });
});
