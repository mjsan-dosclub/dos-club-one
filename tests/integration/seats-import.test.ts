import { describe, it, expect, beforeEach } from "vitest";
import { db } from "@/lib/db";
import { makeAdmin, resetData } from "../helpers";
import { importStudents } from "@/server/seats";
import type { SessionAdmin } from "@/server/auth/session";
import type { EmailMessage, SendResult } from "@/server/email/send";
import type { RuntimeFlags } from "@/server/runtime-flags";
const LIVE: RuntimeFlags = { environment: "production", production: true, zoomTestAllowlist: [] };

const meta = { ip: "127.0.0.1", userAgent: "test" };
const enc = (s: string) => new TextEncoder().encode(s);
const csv = (s: string, name = "students.csv", type = "text/csv") => ({ name, type, bytes: enc(s) });

function mailer(ok = true) {
  const sent: EmailMessage[] = [];
  let n = 0;
  const mail = async (m: EmailMessage): Promise<SendResult> => {
    sent.push(m);
    return ok ? { ok: true, provider: "resend", id: `imp-${++n}` } : { ok: false, reason: "rate_limited", status: 429 };
  };
  return { sent, deps: { mail, flags: LIVE, origin: "https://one.example.test", now: new Date("2027-02-01T10:00:00Z") } };
}

async function setup(seats = 5, role: "COLLEGE_ADMIN" | "ADMIN" = "COLLEGE_ADMIN") {
  const { admin } = await makeAdmin(role);
  const actor: SessionAdmin = { id: admin.id, email: admin.email, name: admin.name, role, totpEnabled: true, canExport: false };
  const ch = await db.chapter.create({ data: { name: "Sample College", seats, startsOn: new Date("2027-01-01"), endsOn: new Date("2027-12-31") } });
  if (role === "COLLEGE_ADMIN") await db.chapterAdmin.create({ data: { adminUserId: admin.id, chapterId: ch.id } });
  return { actor, admin, ch };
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

describe("Import CSV (canvas 20)", () => {
  it("IMP01 adds every valid row as an invited student and emails each one", async () => {
    const { actor, ch } = await setup(5);
    const { sent, deps } = mailer();
    const r = await importStudents(actor, csv("name,email\nAsha Kumar,asha@x.test\nRavi Nair,ravi@x.test\n"), meta, deps);
    expect(r).toMatchObject({ added: 2, emailsSent: 2, skipped: [] });
    expect(await db.member.count({ where: { chapterId: ch.id, status: "INVITED" } })).toBe(2);
    expect(sent.map((m) => m.to.email).sort()).toEqual(["asha@x.test", "ravi@x.test"]);
  });

  it("IMP02 bad rows and emails already registered are skipped with their line number; the rest are still added", async () => {
    const { actor } = await setup(5);
    const { deps } = mailer();
    await importStudents(actor, csv("name,email\nExisting One,exists@x.test\n"), meta, deps);
    const r = await importStudents(actor, csv("name,email\nGood Person,good@x.test\nBad Row,not-an-email\nExisting Again,Exists@x.test\n"), meta, deps);
    expect(r.added).toBe(1);
    expect(r.skipped.map((s) => s.line)).toEqual([3, 4]);
    expect(r.skipped[1]!.message).toMatch(/already registered/i);
  });

  it("IMP03 rows beyond the free seats are skipped, never added; the first rows are", async () => {
    const { actor } = await setup(2);
    const { deps } = mailer();
    const r = await importStudents(actor, csv("name,email\nOne One,1@x.test\nTwo Two,2@x.test\nThree Three,3@x.test\nFour Four,4@x.test\n"), meta, deps);
    expect(r.added).toBe(2);
    expect(r.skipped.map((s) => s.line)).toEqual([4, 5]);
    expect(r.skipped[0]!.message).toMatch(/free seat/i);
    expect(await db.member.count()).toBe(2);
  });

  it("IMP04 a file that fails the checks adds nothing", async () => {
    const { actor } = await setup(5);
    const { sent, deps } = mailer();
    for (const f of [csv("name,email\nA B,a@x.test", "students.xlsx"), csv("name,email\nA B,a@x.test", "students.csv", "application/pdf"), { name: "s.csv", type: "text/csv", bytes: new Uint8Array([0x50, 0x4b, 3, 4, 1, 2]) }, csv("wrong,columns\n1,2")]) {
      const r = await importStudents(actor, f, meta, deps);
      expect(r.fileError).toBeTruthy();
      expect(r.added).toBe(0);
    }
    expect(await db.member.count()).toBe(0);
    expect(sent).toHaveLength(0);
  });

  it("IMP05 if emails cannot be sent (for example the daily limit) the students are still added and the count of sent emails says so", async () => {
    const { actor } = await setup(5);
    const { deps } = mailer(false);
    const r = await importStudents(actor, csv("name,email\nAsha Kumar,asha@x.test\nRavi Nair,ravi@x.test\n"), meta, deps);
    expect(r).toMatchObject({ added: 2, emailsSent: 0 });
    expect(await db.invite.count()).toBe(2); // links exist, so "Copy all pending invites" covers them
  });

  it("IMP06 only a college admin can import; the audit entry holds counts, not addresses", async () => {
    const other = await setup(5, "ADMIN");
    const { deps } = mailer();
    await expect(importStudents(other.actor, csv("name,email\nA B,a@x.test\n"), meta, deps)).rejects.toMatchObject({ status: 403 });
    const { actor, admin } = await setup(5);
    await importStudents(actor, csv("name,email\nAsha Kumar,asha@x.test\n"), meta, deps);
    const rows = await db.auditLog.findMany({ where: { action: "seat.import", actorId: admin.id } });
    expect(rows).toHaveLength(1);
    expect(JSON.stringify(rows[0]!.after)).not.toContain("asha@x.test");
    expect(rows[0]!.after).toMatchObject({ added: 1 });
  });
});
