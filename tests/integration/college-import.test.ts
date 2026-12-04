import { describe, it, expect, beforeEach } from "vitest";
import { db } from "@/lib/db";
import { makeAdmin, resetData } from "../helpers";
import { DAILY_EMAIL_LIMIT, previewImport, runImport } from "@/server/college-import";
import { normaliseEmail } from "@/server/identity/resolve";
import type { SessionAdmin } from "@/server/auth/session";
import type { EmailMessage, SendResult } from "@/server/email/send";
import type { RuntimeFlags } from "@/server/runtime-flags";

const LIVE: RuntimeFlags = { environment: "production", production: true, zoomTestAllowlist: [] };
const meta = { ip: "127.0.0.1", userAgent: "test" };
const NOW = new Date("2027-02-01T10:00:00Z");
const file = (s: string, name = "students.csv", type = "text/csv") => ({ name, type, bytes: new TextEncoder().encode(s) });
const lines = (n: number, from = 1) => Array.from({ length: n }, (_, i) => `Student ${from + i},s${from + i}@example.test`).join("\n");
function mailer() {
  const sent: EmailMessage[] = [];
  let n = 0;
  const mail = async (m: EmailMessage): Promise<SendResult> => (sent.push(m), { ok: true, provider: "resend", id: `m-${++n}` });
  return { sent, deps: { mail, flags: LIVE, origin: "https://one.example.test", now: NOW } };
}
async function setup(seats = 5) {
  const { admin } = await makeAdmin("COLLEGE_ADMIN");
  const actor: SessionAdmin = { id: admin.id, email: admin.email, name: admin.name, role: "COLLEGE_ADMIN", totpEnabled: true, canExport: false };
  const ch = await db.chapter.create({ data: { name: "Sample College", seats, startsOn: new Date("2027-01-01"), endsOn: new Date("2027-12-31") } });
  await db.chapterAdmin.create({ data: { adminUserId: admin.id, chapterId: ch.id } });
  return { actor, ch };
}
const seatMember = (chapterId: string, n: number, status: "ACTIVE" | "INVITED" | "DEACTIVATED" = "ACTIVE") =>
  db.member.create({ data: { name: `Old ${n}`, email: `old${n}@example.test`, emailKey: normaliseEmail(`old${n}@example.test`), chapterId, status } });

beforeEach(async () => {
  await resetData();
  await db.invite.deleteMany(); await db.identityLink.deleteMany(); await db.emailMessage.deleteMany(); await db.member.deleteMany();
  await db.chapter.deleteMany({ where: { kind: "COLLEGE" } });
});

describe("College import (board 85, DC-022, DC-152)", () => {
  it("CIM-01 the check saves nothing and says what it found for every row", async () => {
    const { actor } = await setup(8);
    const r = await previewImport(actor, file(`name,email\nStudent One,one@example.test\nStudent Three,three@example\nStudent Four,four@example.test`));
    expect(r.fileError).toBeUndefined();
    expect(r.counts).toEqual({ read: 3, ready: 2, fix: 1, registered: 0, noseat: 0 });
    expect(r.rows.map((x) => [x.line, x.status, x.name, x.finding])).toEqual([[2, "ready", "Student One", "Invite email will be sent"], [3, "fix", "Student Three", "Email is not valid"], [4, "ready", "Student Four", "Invite email will be sent"]]);
    expect(await db.member.count()).toBe(0);
    expect(await db.invite.count()).toBe(0);
  });

  it("CIM-02 a student already in any chapter is Already registered; a removed student is free again", async () => {
    const { actor } = await setup(8);
    const other = await db.chapter.create({ data: { name: "Other College", seats: 5, startsOn: new Date("2027-01-01"), endsOn: new Date("2027-12-31") } });
    await seatMember(other.id, 1); await seatMember(other.id, 2, "INVITED"); await seatMember(other.id, 3, "DEACTIVATED");
    const r = await previewImport(actor, file(`name,email\nA One,old1@example.test\nB Two,OLD2@example.test\nC Three,old3@example.test`));
    expect(r.rows.map((x) => x.status)).toEqual(["registered", "registered", "ready"]);
    expect(r.rows[0]!.finding).toBe("Already in a chapter. Cannot be added to another.");
    expect(r.counts).toMatchObject({ registered: 2, ready: 1 });
  });

  it("CIM-03 Ready rows beyond the free seats show \"No more Seats\" and only the free seats are added", async () => {
    const { actor, ch } = await setup(5);
    await seatMember(ch.id, 1); await seatMember(ch.id, 2); await seatMember(ch.id, 3); // 2 free
    const m = mailer();
    const p = await previewImport(actor, file(`name,email\n${lines(4)}`));
    expect(p).toMatchObject({ seats: 5, used: 3, free: 2 });
    expect(p.rows.map((x) => x.status)).toEqual(["ready", "ready", "noseat", "noseat"]);
    expect(p.rows[2]!.finding).toBe("No more Seats");
    const r = await runImport(actor, file(`name,email\n${lines(4)}`), meta, m.deps);
    expect(r).toMatchObject({ added: 2, emailsSent: 2, copyLink: 0, notImported: { fix: 0, registered: 0, noseat: 2 } });
    expect(await db.member.count({ where: { chapterId: ch.id, status: { not: "DEACTIVATED" } } })).toBe(5);
  });

  it("CIM-04 the file rules: .csv only, text, 200 KB, header name,email", async () => {
    const { actor } = await setup();
    expect((await previewImport(actor, file("name,email\n", "students.xlsx"))).fileError?.kind).toBe("type");
    expect((await previewImport(actor, file("name,email\n", "students.csv", "application/pdf"))).fileError?.kind).toBe("type");
    expect((await previewImport(actor, file(`name,email\n${"x".repeat(200 * 1024)}`))).fileError).toMatchObject({ kind: "large", title: "This file is over 200 KB" });
    const miss = await previewImport(actor, file("name,phone\nA B,1"));
    expect(miss.fileError).toMatchObject({ kind: "column", title: "Column email is missing", hint: "The header row must be name,email. Download the template to see it." });
    expect((await previewImport(actor, { name: "a.csv", type: "text/csv", bytes: new Uint8Array([0x50, 0x4b, 0x03, 0x04, 1]) })).fileError?.kind).toBe("other");
  });

  it("CIM-05 each new student gets the invite email; the 101st email of the day is not sent but the student is added", async () => {
    const { actor, ch } = await setup(150);
    const m = mailer();
    for (let i = 0; i < DAILY_EMAIL_LIMIT - 2; i++) {
      const mem = await seatMember(ch.id, 1000 + i);
      await db.emailMessage.create({ data: { provider: "resend", providerMessageId: `old-${i}`, kind: "invite", memberId: mem.id, createdAt: new Date("2027-02-01T01:00:00Z") } }); // 06:30 IST, today
    }
    const r = await runImport(actor, file(`name,email\n${lines(4)}`), meta, m.deps);
    expect(r).toMatchObject({ added: 4, emailsSent: 2, copyLink: 2, limitReached: true });
    expect(m.sent).toHaveLength(2);
    const pending = await db.member.findMany({ where: { email: { startsWith: "s" }, status: "INVITED" } });
    expect(pending).toHaveLength(4); // all four are on Seats and invites, two with a link to copy
  });

  it("CIM-06 the day is the India day: emails before 00:00 IST do not count against today", async () => {
    const { actor, ch } = await setup(150);
    for (let i = 0; i < 100; i++) {
      const mem = await seatMember(ch.id, 2000 + i);
      await db.emailMessage.create({ data: { provider: "resend", providerMessageId: `y-${i}`, kind: "invite", memberId: mem.id, createdAt: new Date("2027-01-31T18:00:00Z") } });
    }
    const m = mailer();
    const r = await runImport(actor, file(`name,email\n${lines(2)}`), meta, m.deps);
    expect(r).toMatchObject({ added: 2, emailsSent: 2, limitReached: false });
  });

  it("CIM-07 only the chapter's own admin; the import changes nothing in another chapter", async () => {
    const { actor } = await setup(3);
    const other = await db.chapter.create({ data: { name: "Other College", seats: 5, startsOn: new Date("2027-01-01"), endsOn: new Date("2027-12-31") } });
    await seatMember(other.id, 1);
    const r = await runImport(actor, file(`name,email\n${lines(2)}`), meta, mailer().deps);
    expect(r.preview).toMatchObject({ chapterName: "Sample College", seats: 3, used: 0, free: 3 });
    expect(await db.member.count({ where: { chapterId: other.id } })).toBe(1);
    const sa = (await makeAdmin("SUPER_ADMIN")).admin;
    await expect(previewImport({ id: sa.id, email: sa.email, name: sa.name, role: "SUPER_ADMIN", totpEnabled: true, canExport: false }, file("name,email\n"))).rejects.toThrow();
  });
});
