import { describe, it, expect, beforeEach } from "vitest";
import { createHash } from "node:crypto";
import { db } from "@/lib/db";
import { makeAdmin, resetData } from "../helpers";
import { seatsCsv, addStudent, copyAllPending, copyInviteMessage, fixEmail, listSeats, removeStudent, revokeInvite } from "@/server/seats";
import { getInvitePreview } from "@/server/identity/invite";
import { createMemberSession } from "@/server/identity/session";
import type { SessionAdmin } from "@/server/auth/session";
import type { EmailMessage, SendResult } from "@/server/email/send";
import type { RuntimeFlags } from "@/server/runtime-flags";
const LIVE: RuntimeFlags = { environment: "production", production: true, zoomTestAllowlist: [] };

const sha = (s: string) => createHash("sha256").update(s).digest("hex");
const asSession = (a: { id: string; email: string; name: string; role: SessionAdmin["role"] }): SessionAdmin => ({ id: a.id, email: a.email, name: a.name, role: a.role, totpEnabled: true, canExport: false });
const meta = { ip: "127.0.0.1", userAgent: "test" };
const ORIGIN = "https://one.example.test";

function mailbox(result: SendResult = { ok: true, provider: "resend", id: "" }) {
  const sent: EmailMessage[] = [];
  let n = 0;
  const mail = async (m: EmailMessage): Promise<SendResult> => {
    sent.push(m);
    return result.ok ? { ...result, id: `msg-${++n}` } : result;
  };
  return { sent, deps: { mail, flags: LIVE, origin: ORIGIN, now: new Date("2027-02-01T10:00:00Z") } };
}
const tokenIn = (m: EmailMessage) => m.text.match(/\/invite\/([A-Za-z0-9_-]+)/)![1]!;

async function setup(seats = 3, startsOn = "2027-01-01", endsOn = "2027-12-31", name = "Sample College") {
  const { admin } = await makeAdmin("COLLEGE_ADMIN");
  const chapter = await db.chapter.create({ data: { name, seats, startsOn: new Date(startsOn), endsOn: new Date(endsOn), adminEmail: admin.email } });
  await db.chapterAdmin.create({ data: { adminUserId: admin.id, chapterId: chapter.id } });
  return { admin, actor: asSession(admin), chapter };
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

describe("add student and invite email (canvas 20)", () => {
  it("SEAT01 adds an invited member to the admin's chapter, issues a 14-day one-time link and emails it", async () => {
    const { actor, chapter } = await setup();
    const { sent, deps } = mailbox();
    const r = await addStudent(actor, { name: "Asha Kumar", email: "Asha.K@college.example.test" }, meta, deps);
    expect(r.emailSent).toBe(true);
    const m = await db.member.findUniqueOrThrow({ where: { id: r.memberId } });
    expect(m).toMatchObject({ name: "Asha Kumar", status: "INVITED", chapterId: chapter.id, email: "asha.k@college.example.test" });
    expect(sent).toHaveLength(1);
    expect(sent[0]!.to.email).toBe("asha.k@college.example.test");
    expect(sent[0]!.subject).toBe("Asha, your seat at DOS Club ONE is ready");
    const token = tokenIn(sent[0]!);
    const inv = await db.invite.findFirstOrThrow({ where: { memberId: m.id } });
    expect(inv.tokenHash).toBe(sha(token));
    expect(inv.expiresAt.getTime() - deps.now.getTime()).toBe(14 * 864e5);
    expect(sent[0]!.html).toContain(`${ORIGIN}/invite/${token}`);
    expect(await getInvitePreview(token, deps.now)).toMatchObject({ college: "Sample College", maskedEmail: "a*****k@college.example.test" }); // the invite page names the chapter
    const row = await db.emailMessage.findFirstOrThrow({ where: { memberId: m.id } });
    expect(row).toMatchObject({ provider: "resend", providerMessageId: "msg-1", kind: "invite", status: "SENT" });
  });

  it("SEAT02 if the email cannot be sent the student is still added and the admin is told to copy the invite instead", async () => {
    const { actor } = await setup();
    const { deps } = mailbox({ ok: false, reason: "unavailable" });
    const r = await addStudent(actor, { name: "Asha Kumar", email: "asha@college.example.test" }, meta, deps);
    expect(r.emailSent).toBe(false);
    expect(r.emailProblem).toBe("unavailable");
    expect(await db.member.count()).toBe(1);
    expect(await db.invite.count()).toBe(1);
    expect(await db.emailMessage.count()).toBe(0);
  });

  it("SEAT03 invalid name or email is refused and nothing is created", async () => {
    const { actor } = await setup();
    const { sent, deps } = mailbox();
    await expect(addStudent(actor, { name: "A", email: "asha@college.example.test" }, meta, deps)).rejects.toThrow();
    await expect(addStudent(actor, { name: "Asha Kumar", email: "nope" }, meta, deps)).rejects.toThrow();
    expect(await db.member.count()).toBe(0);
    expect(sent).toHaveLength(0);
  });
});

describe("seats", () => {
  it("SEAT04 a full chapter refuses another student; removing or revoking frees a seat", async () => {
    const { actor } = await setup(2);
    const { deps } = mailbox();
    const a = await addStudent(actor, { name: "Student One", email: "one@college.example.test" }, meta, deps);
    const b = await addStudent(actor, { name: "Student Two", email: "two@college.example.test" }, meta, deps);
    await expect(addStudent(actor, { name: "Student Three", email: "three@college.example.test" }, meta, deps)).rejects.toMatchObject({ status: 409 });
    await revokeInvite(actor, a.memberId, meta);
    await expect(addStudent(actor, { name: "Student Three", email: "three@college.example.test" }, meta, deps)).resolves.toBeTruthy();
    await db.member.update({ where: { id: b.memberId }, data: { status: "ACTIVE" } });
    await expect(addStudent(actor, { name: "Student Four", email: "four@college.example.test" }, meta, deps)).rejects.toMatchObject({ status: 409 });
    await removeStudent(actor, b.memberId, meta);
    await expect(addStudent(actor, { name: "Student Four", email: "four@college.example.test" }, meta, deps)).resolves.toBeTruthy();
  });

  it("SEAT05 seats can be filled before the chapter starts, but not after it has ended", async () => {
    const early = await setup(5, "2027-03-01", "2028-02-28");
    const { deps } = mailbox(); // 1 Feb 2027: not started yet
    await expect(addStudent(early.actor, { name: "Early Student", email: "early@college.example.test" }, meta, deps)).resolves.toBeTruthy();
    const ended = await setup(5, "2025-01-01", "2025-12-31", "Old College");
    await expect(addStudent(ended.actor, { name: "Late Student", email: "late@college.example.test" }, meta, deps)).rejects.toMatchObject({ status: 409 });
  });

  it("SEAT06 an email that is active or invited anywhere is refused (also across spellings); a removed or revoked student can be added again, here or in another chapter", async () => {
    const a = await setup(5, "2027-01-01", "2027-12-31", "College A");
    const b = await setup(5, "2027-01-01", "2027-12-31", "College B");
    const { deps } = mailbox();
    await addStudent(a.actor, { name: "Dotted Name", email: "d.o.t@gmail.com" }, meta, deps);
    await expect(addStudent(a.actor, { name: "Dotted Name", email: "dot@googlemail.com" }, meta, deps)).rejects.toMatchObject({ status: 409 });
    await expect(addStudent(b.actor, { name: "Dotted Name", email: "dot+x@gmail.com" }, meta, deps)).rejects.toMatchObject({ status: 409 });
    const m = await db.member.findFirstOrThrow();
    await revokeInvite(a.actor, m.id, meta);
    // revoked in A: free again for the same chapter...
    const again = await addStudent(a.actor, { name: "Dotted Name", email: "dot@gmail.com" }, meta, deps);
    expect(again.memberId).toBe(m.id);
    expect((await db.member.findUniqueOrThrow({ where: { id: m.id } })).status).toBe("INVITED");
    // ...and for another chapter: the same record moves there, A's seat is freed, B's is used
    await revokeInvite(a.actor, m.id, meta);
    const moved = await addStudent(b.actor, { name: "Dotted Name", email: "dot@gmail.com" }, meta, deps);
    expect(moved.memberId).toBe(m.id);
    expect((await db.member.findUniqueOrThrow({ where: { id: m.id } })).chapterId).toBe(b.chapter.id);
    expect((await listSeats(a.actor, deps.now)).seats).toHaveLength(0);
    expect((await listSeats(b.actor, deps.now)).seats).toHaveLength(1);
    // and now it is taken again, by B
    await expect(addStudent(a.actor, { name: "Dotted Name", email: "dot@gmail.com" }, meta, deps)).rejects.toMatchObject({ status: 409 });
  });

  it("SEAT07 a college admin only ever sees and changes their own chapter; other roles and unlinked admins are refused", async () => {
    const a = await setup();
    const b = await setup(3, "2027-01-01", "2027-12-31", "College B");
    const { deps } = mailbox();
    const theirs = await addStudent(b.actor, { name: "Other Student", email: "other@college.example.test" }, meta, deps);
    expect((await listSeats(a.actor, deps.now)).seats).toHaveLength(0);
    for (const fn of [() => copyInviteMessage(a.actor, theirs.memberId, meta, deps), () => revokeInvite(a.actor, theirs.memberId, meta), () => removeStudent(a.actor, theirs.memberId, meta), () => fixEmail(a.actor, theirs.memberId, "new@college.example.test", meta, deps)]) {
      await expect(fn()).rejects.toMatchObject({ status: 404 });
    }
    expect((await db.member.findUniqueOrThrow({ where: { id: theirs.memberId } })).status).toBe("INVITED");
    for (const role of ["SUPER_ADMIN", "ADMIN", "VIEWER"] as const) {
      const { admin } = await makeAdmin(role);
      await expect(listSeats(asSession(admin), deps.now)).rejects.toMatchObject({ status: 403 });
      await expect(addStudent(asSession(admin), { name: "Nope Nope", email: "nope@college.example.test" }, meta, deps)).rejects.toMatchObject({ status: 403 });
    }
    const { admin: loose } = await makeAdmin("COLLEGE_ADMIN"); // a college admin account with no chapter
    await expect(listSeats(asSession(loose), deps.now)).rejects.toMatchObject({ status: 403 });
  });
});

describe("invites", () => {
  it("SEAT08 'Copy invite message' issues a fresh link, the older link stops working, and the message holds only that student's own link", async () => {
    const { actor } = await setup();
    const { sent, deps } = mailbox();
    const r = await addStudent(actor, { name: "Asha Kumar", email: "asha@college.example.test" }, meta, deps);
    const first = tokenIn(sent[0]!);
    expect(await getInvitePreview(first, deps.now)).not.toBeNull();
    const c = await copyInviteMessage(actor, r.memberId, meta, deps);
    const second = c.text.match(/\/invite\/([A-Za-z0-9_-]+)/)![1]!;
    expect(second).not.toBe(first);
    expect(await getInvitePreview(first, deps.now)).toBeNull();
    expect(await getInvitePreview(second, deps.now)).not.toBeNull();
    expect(c.text).toContain(`${ORIGIN}/invite/${second}`);
    expect(c.text).toContain("Asha");
    expect(c.text).toMatch(/14 days/);
    expect(await db.invite.count({ where: { memberId: r.memberId } })).toBe(1);
  });

  it("SEAT09 'Copy all pending invites' covers every invited student once and nobody else", async () => {
    const { actor } = await setup(5);
    const { deps } = mailbox();
    const a = await addStudent(actor, { name: "Student One", email: "one@college.example.test" }, meta, deps);
    await addStudent(actor, { name: "Student Two", email: "two@college.example.test" }, meta, deps);
    await db.member.update({ where: { id: a.memberId }, data: { status: "ACTIVE" } });
    const all = await copyAllPending(actor, meta, deps);
    expect(all.count).toBe(1);
    expect(all.text).toContain("Student Two");
    expect(all.text).not.toContain("Student One");
  });

  it("SEAT10 revoking an invite ends it, frees the seat and keeps the record (soft delete); only an invited student can be revoked", async () => {
    const { actor } = await setup();
    const { sent, deps } = mailbox();
    const r = await addStudent(actor, { name: "Asha Kumar", email: "asha@college.example.test" }, meta, deps);
    await revokeInvite(actor, r.memberId, meta);
    const m = await db.member.findUniqueOrThrow({ where: { id: r.memberId } });
    expect(m.status).toBe("DEACTIVATED");
    expect(m.deactivatedAt).not.toBeNull();
    expect(await getInvitePreview(tokenIn(sent[0]!), deps.now)).toBeNull();
    await expect(revokeInvite(actor, r.memberId, meta)).rejects.toMatchObject({ status: 409 });
    expect((await listSeats(actor, deps.now)).seats).toHaveLength(0);
  });

  it("SEAT11 removing an active student signs them out at once, frees the seat and writes an audit entry", async () => {
    const { actor, admin } = await setup();
    const { deps } = mailbox();
    const r = await addStudent(actor, { name: "Asha Kumar", email: "asha@college.example.test" }, meta, deps);
    await db.member.update({ where: { id: r.memberId }, data: { status: "ACTIVE" } });
    await createMemberSession(r.memberId);
    await removeStudent(actor, r.memberId, meta);
    expect((await db.member.findUniqueOrThrow({ where: { id: r.memberId } })).status).toBe("DEACTIVATED");
    expect(await db.memberSession.count({ where: { memberId: r.memberId } })).toBe(0);
    await expect(removeStudent(actor, r.memberId, meta)).rejects.toMatchObject({ status: 409 });
    const rows = await db.auditLog.findMany({ where: { action: "seat.remove", actorId: admin.id } });
    expect(rows).toHaveLength(1);
    expect(rows[0]!.entityId).toBe(r.memberId);
  });

  it("SEAT12 the list shows Active, Invited and Bounced; removed students are not listed", async () => {
    const { actor } = await setup(6);
    const { deps } = mailbox();
    const active = await addStudent(actor, { name: "Active One", email: "active@college.example.test" }, meta, deps);
    await addStudent(actor, { name: "Invited Two", email: "invited@college.example.test" }, meta, deps);
    const bounced = await addStudent(actor, { name: "Bounced Three", email: "bounced@college.example.test" }, meta, deps);
    const gone = await addStudent(actor, { name: "Gone Four", email: "gone@college.example.test" }, meta, deps);
    await db.member.update({ where: { id: active.memberId }, data: { status: "ACTIVE" } });
    await db.emailMessage.updateMany({ where: { memberId: bounced.memberId }, data: { status: "BOUNCED", bounceType: "Permanent" } });
    await revokeInvite(actor, gone.memberId, meta);
    const { seats, summary } = await listSeats(actor, deps.now);
    expect(Object.fromEntries(seats.map((s) => [s.name, s.status]))).toEqual({ "Active One": "active", "Invited Two": "invited", "Bounced Three": "bounced" });
    expect(summary).toMatchObject({ seats: 6, used: 3, endsOn: "2027-12-31" });
  });

  it("SEAT13 'Fix email' on a bounced student changes the address, kills the old link, sends a new invite and clears Bounced", async () => {
    const { actor, admin } = await setup();
    const { sent, deps } = mailbox();
    const r = await addStudent(actor, { name: "Bounced Three", email: "typo@college.example.test" }, meta, deps);
    const oldToken = tokenIn(sent[0]!);
    await db.emailMessage.updateMany({ where: { memberId: r.memberId }, data: { status: "BOUNCED", bounceType: "Permanent" } });
    await addStudent(actor, { name: "Taken Person", email: "taken@college.example.test" }, meta, deps);
    await expect(fixEmail(actor, r.memberId, "taken@college.example.test", meta, deps)).rejects.toMatchObject({ status: 409 });
    const fixed = await fixEmail(actor, r.memberId, "Right@College.example.test", meta, deps);
    expect(fixed.emailSent).toBe(true);
    const m = await db.member.findUniqueOrThrow({ where: { id: r.memberId } });
    expect(m.email).toBe("right@college.example.test");
    expect(await getInvitePreview(oldToken, deps.now)).toBeNull();
    expect(sent.at(-1)!.to.email).toBe("right@college.example.test");
    const { seats } = await listSeats(actor, deps.now);
    expect(seats.find((s) => s.name === "Bounced Three")!.status).toBe("invited");
    expect(await db.auditLog.count({ where: { action: "seat.fix_email", actorId: admin.id } })).toBe(1);
  });

  it("SEAT14 audit entries for adding a student never contain an invite token", async () => {
    const { actor } = await setup();
    const { sent, deps } = mailbox();
    await addStudent(actor, { name: "Asha Kumar", email: "asha@college.example.test" }, meta, deps);
    const rows = await db.auditLog.findMany({ where: { action: "seat.add" } });
    expect(rows).toHaveLength(1);
    expect(JSON.stringify([rows[0]!.before, rows[0]!.after])).not.toContain(tokenIn(sent[0]!));
  });
});

describe("seat list download (DC-047)", () => {
  it("CH28 the college admin can download their own seat list, formula cells are neutralised, and nobody else's students appear", async () => {
    const a = await setup(5, "2027-01-01", "2027-12-31", "Alpha College");
    const b = await setup(5, "2027-01-01", "2027-12-31", "Beta College");
    const { deps } = mailbox();
    await addStudent(a.actor, { name: "=Asha()", email: "asha@college.example.test" }, meta, deps);
    await addStudent(b.actor, { name: "Other", email: "other@college.example.test" }, meta, deps);
    const csv = await seatsCsv(a.actor);
    expect(csv.split("\r\n")[0]).toBe("Name,Email,Status");
    expect(csv).toContain("'=Asha()");
    expect(csv).not.toContain("other@college");
    expect(csv.trim().split("\r\n")).toHaveLength(2);
  });
});

describe("invite email and the test list (OQ-38)", () => {
  it("SEAT-TL outside the live site an address off the test list gets no email, and a listed one does; the invite still exists for WhatsApp", async () => {
    const { chapter, actor } = await setup();
    const dev: RuntimeFlags = { environment: "development", production: false, zoomTestAllowlist: ["listed@college.example.test"] };
    const { sent, deps } = mailbox();
    const off = await addStudent(actor, { name: "Not Listed", email: "off@college.example.test" }, meta, { ...deps, flags: dev });
    expect(off).toMatchObject({ emailSent: false, emailProblem: "not_on_test_list" });
    expect(sent).toHaveLength(0);
    expect(await db.invite.count({ where: { memberId: off.memberId } })).toBe(1);
    const on = await addStudent(actor, { name: "Listed One", email: "Listed@college.example.test" }, meta, { ...deps, flags: dev });
    expect(on.emailSent).toBe(true);
    expect(sent.map((m) => m.to.email)).toEqual(["listed@college.example.test"]);
    expect(chapter.id).toBeTruthy();
  });
});
