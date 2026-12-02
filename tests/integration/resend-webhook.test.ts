import { describe, it, expect, beforeEach } from "vitest";
import { createHmac } from "node:crypto";
import { db } from "@/lib/db";
import { makeAdmin, resetData } from "../helpers";
import { handleResendWebhook } from "@/server/email/bounces";
import { POST } from "@/app/api/webhooks/resend/route";
import { addStudent, listSeats } from "@/server/seats";
import type { SessionAdmin } from "@/server/auth/session";
import type { SendResult } from "@/server/email/send";
import type { RuntimeFlags } from "@/server/runtime-flags";
const LIVE: RuntimeFlags = { environment: "production", production: true, zoomTestAllowlist: [] };

// A made-up signing secret in the Svix shape (whsec_ + base64), built at run time so no secret-looking literal is committed.
const SECRET = ["whsec", Buffer.from("local-test-signing-key-0123456789").toString("base64")].join("_");
const NOW = 1_800_000_000;

function sign(body: string, id = "msg_evt_1", ts = String(NOW), secret = SECRET) {
  const key = Buffer.from(secret.slice(6), "base64");
  const sig = createHmac("sha256", key).update(`${id}.${ts}.${body}`).digest("base64");
  return { id, timestamp: ts, signature: `v1,${sig}` };
}
const bounceBody = (emailId: string, type = "Permanent") => JSON.stringify({ type: "email.bounced", created_at: "2027-02-01T10:00:00Z", data: { email_id: emailId, to: ["x@example.test"], bounce: { type, subType: "MessageRejected", message: "mailbox does not exist" } } });

const meta = { ip: "127.0.0.1", userAgent: "test" };
const deps = { mail: async (): Promise<SendResult> => ({ ok: true, provider: "resend", id: "resend-msg-42" }), flags: LIVE, origin: "https://one.example.test", now: new Date("2027-02-01T10:00:00Z") };

async function invitedStudent() {
  const { admin } = await makeAdmin("COLLEGE_ADMIN");
  const actor: SessionAdmin = { id: admin.id, email: admin.email, name: admin.name, role: "COLLEGE_ADMIN", totpEnabled: true, canExport: false };
  const ch = await db.chapter.create({ data: { name: "Sample College", seats: 3, startsOn: new Date("2027-01-01"), endsOn: new Date("2027-12-31") } });
  await db.chapterAdmin.create({ data: { adminUserId: admin.id, chapterId: ch.id } });
  const r = await addStudent(actor, { name: "Asha Kumar", email: "asha@college.example.test" }, meta, deps);
  return { actor, memberId: r.memberId };
}

beforeEach(async () => {
  await resetData();
  await db.emailMessage.deleteMany();
  await db.memberSession.deleteMany();
  await db.invite.deleteMany();
  await db.identityLink.deleteMany();
  await db.member.deleteMany();
  await db.chapter.deleteMany({ where: { kind: "COLLEGE" } });
});

describe("Resend bounce webhook (DC-017, DC-022)", () => {
  it("WHK10 with no signing secret set the endpoint refuses everything and changes nothing", async () => {
    const { memberId } = await invitedStudent();
    const body = bounceBody("resend-msg-42");
    const r = await handleResendWebhook({ rawBody: body, ...sign(body), secret: undefined, nowSeconds: NOW });
    expect(r.status).toBe(503);
    expect((await db.emailMessage.findFirstOrThrow({ where: { memberId } })).status).toBe("SENT");
  });

  it("WHK11 a missing, wrong or tampered signature is refused", async () => {
    const { memberId } = await invitedStudent();
    const body = bounceBody("resend-msg-42");
    const good = sign(body);
    expect((await handleResendWebhook({ rawBody: body, id: good.id, timestamp: good.timestamp, signature: "", secret: SECRET, nowSeconds: NOW })).status).toBe(401);
    expect((await handleResendWebhook({ rawBody: body.replace("Permanent", "Temporary"), ...good, secret: SECRET, nowSeconds: NOW })).status).toBe(401);
    const other = ["whsec", Buffer.from("another-signing-key-9876543210ab").toString("base64")].join("_");
    expect((await handleResendWebhook({ rawBody: body, ...sign(body, "msg_evt_1", String(NOW), other), secret: SECRET, nowSeconds: NOW })).status).toBe(401);
    expect((await db.emailMessage.findFirstOrThrow({ where: { memberId } })).status).toBe("SENT");
  });

  it("WHK12 a signed bounce marks the invite email Bounced, records the type, and the Seats list shows Bounced", async () => {
    const { actor, memberId } = await invitedStudent();
    const body = bounceBody("resend-msg-42");
    const r = await handleResendWebhook({ rawBody: body, ...sign(body), secret: SECRET, nowSeconds: NOW });
    expect(r.status).toBe(200);
    expect(await db.emailMessage.findFirstOrThrow({ where: { memberId } })).toMatchObject({ status: "BOUNCED", bounceType: "Permanent" });
    expect((await listSeats(actor, deps.now)).seats[0]!.status).toBe("bounced");
    expect(await db.auditLog.count({ where: { action: "seat.invite_bounced", entityId: memberId } })).toBe(1);
  });

  it("WHK13 the same event delivered twice is harmless (at-least-once delivery)", async () => {
    const { memberId } = await invitedStudent();
    const body = bounceBody("resend-msg-42");
    const s = sign(body);
    expect((await handleResendWebhook({ rawBody: body, ...s, secret: SECRET, nowSeconds: NOW })).status).toBe(200);
    expect((await handleResendWebhook({ rawBody: body, ...s, secret: SECRET, nowSeconds: NOW })).status).toBe(200);
    expect(await db.emailMessage.count({ where: { memberId, status: "BOUNCED" } })).toBe(1);
    expect(await db.auditLog.count({ where: { action: "seat.invite_bounced", entityId: memberId } })).toBe(1);
  });

  it("WHK14 an event for an unknown email, or any other event type, is acknowledged and ignored so the provider stops retrying", async () => {
    const { memberId } = await invitedStudent();
    const unknown = bounceBody("not-one-of-ours");
    expect((await handleResendWebhook({ rawBody: unknown, ...sign(unknown), secret: SECRET, nowSeconds: NOW })).status).toBe(200);
    const delivered = JSON.stringify({ type: "email.delivered", data: { email_id: "resend-msg-42" } });
    expect((await handleResendWebhook({ rawBody: delivered, ...sign(delivered), secret: SECRET, nowSeconds: NOW })).status).toBe(200);
    expect((await db.emailMessage.findFirstOrThrow({ where: { memberId } })).status).toBe("SENT");
  });

  it("WHK15 a signed but malformed body is a 400; an oversized body is refused before anything is checked; an old timestamp is refused", async () => {
    await invitedStudent();
    const bad = "{not json";
    expect((await handleResendWebhook({ rawBody: bad, ...sign(bad), secret: SECRET, nowSeconds: NOW })).status).toBe(400);
    const huge = "x".repeat(70_000);
    expect((await handleResendWebhook({ rawBody: huge, ...sign(huge), secret: SECRET, nowSeconds: NOW })).status).toBe(413);
    const body = bounceBody("resend-msg-42");
    expect((await handleResendWebhook({ rawBody: body, ...sign(body), secret: SECRET, nowSeconds: NOW + 3600 })).status).toBe(401);
  });

  it("WHK16 the route reads the Svix headers from the request and answers 503 until RESEND_WEBHOOK_SECRET is set", async () => {
    const body = bounceBody("resend-msg-42");
    const s = sign(body, "msg_evt_9", String(Math.floor(Date.now() / 1000)));
    const req = () => new Request("https://one.example.test/api/webhooks/resend", { method: "POST", body, headers: { "svix-id": s.id, "svix-timestamp": s.timestamp, "svix-signature": s.signature } });
    const prev = process.env.RESEND_WEBHOOK_SECRET;
    delete process.env.RESEND_WEBHOOK_SECRET;
    expect((await POST(req())).status).toBe(503);
    process.env.RESEND_WEBHOOK_SECRET = SECRET;
    expect((await POST(req())).status).toBe(200);
    if (prev === undefined) delete process.env.RESEND_WEBHOOK_SECRET;
    else process.env.RESEND_WEBHOOK_SECRET = prev;
  });
});
