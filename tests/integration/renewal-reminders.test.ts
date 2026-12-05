import { describe, it, expect, beforeEach } from "vitest";
import { db } from "@/lib/db";
import { resetData } from "../helpers";
import { sendRenewalReminders } from "@/server/chapter-renewal-reminders";
import type { EmailMessage, SendResult } from "@/server/email/send";

const NOW = new Date("2027-11-01T05:00:00Z"); // 10:30 IST on 1 Nov 2027
const iso = (offset: number) => new Date(NOW.getTime() + offset * 86_400_000).toISOString().slice(0, 10);
const names = ["Rm A", "Rm B", "Rm C", "Rm D", "Rm E", "Rm F", "Rm G", "Rm H", "Rm I"];
let sentMail: EmailMessage[] = [];
let n = 0;
const mail = async (m: EmailMessage): Promise<SendResult> => { sentMail.push(m); return { ok: true, provider: "ses", id: `ses-${++n}` }; };
const chapter = (name: string, daysLeft: number, extra: Record<string, unknown> = {}) =>
  db.chapter.create({ data: { name, seats: 10, startsOn: new Date("2026-01-01"), endsOn: new Date(iso(daysLeft)), adminName: "Dr. Rao", adminEmail: `${name.replace(" ", "").toLowerCase()}@admin.example.test`, ...extra } });

beforeEach(async () => {
  await resetData();
  await db.chapter.deleteMany({ where: { name: { in: names } } });
  await db.billingSettings.update({ where: { id: 1 }, data: { contactEmail: "team@club.example.test" } });
  sentMail = []; n = 0;
});

describe("renewal reminders to the college admin (DC-206, board 97)", () => {
  it("REM-01 sends on 30, 14, 7, 1 and 0 days (20 days left catches up with the 30 day one; 31 days and an ended term get nothing), once per day count; to the admin, the extra address and the team; the notice is recorded", async () => {
    for (const [i, d] of [30, 14, 7, 1, 0, 31, 20, -2].entries()) await chapter(names[i]!, d, i === 0 ? { extraEmail: "extra@admin.example.test" } : {});
    const r = await sendRenewalReminders({ now: NOW, mail, origin: "https://one.example.test" });
    expect(r.sent).toBe(6);
    const rows = await db.chapterNotice.findMany({ where: { chapter: { name: { in: names } } }, include: { chapter: true } });
    expect(rows.map((x) => x.daysLeft).sort((a, b) => a - b)).toEqual([0, 1, 7, 14, 30, 30]);
    const a = rows.find((x) => x.daysLeft === 30)!;
    expect(a.providerMessageId).toMatch(/^ses-/);
    const to = sentMail.filter((m) => m.subject.includes("Rm A")).map((m) => m.to.email).sort();
    expect(to).toEqual(["extra@admin.example.test", "rma@admin.example.test", "team@club.example.test"]);
    expect(sentMail.some((m) => m.subject.includes("Rm E") && /ended/i.test(m.subject))).toBe(true);
    sentMail = [];
    expect((await sendRenewalReminders({ now: NOW, mail })).sent).toBe(0); // the same day again: nothing
    expect(sentMail).toHaveLength(0);
  });
  it("REM-02 a missed day catches up with the latest threshold passed, and an older threshold is not sent after a newer one", async () => {
    const c = await chapter(names[0]!, 10);
    expect((await sendRenewalReminders({ now: NOW, mail })).sent).toBe(1);
    expect((await db.chapterNotice.findFirstOrThrow({ where: { chapterId: c.id } })).daysLeft).toBe(14);
    expect((await sendRenewalReminders({ now: new Date(NOW.getTime() + 86_400_000), mail })).sent).toBe(0); // 9 days left: 14 is sent already
    expect((await sendRenewalReminders({ now: new Date(NOW.getTime() + 4 * 86_400_000), mail })).sent).toBe(1); // 6 days left: the 7 day reminder
    expect((await db.chapterNotice.findMany({ where: { chapterId: c.id } })).map((x) => x.daysLeft).sort((a, b) => a - b)).toEqual([7, 14]);
  });
  it("REM-03 no reminder for a suspended, deleted or common chapter, or while a renewal waits for the college admin's choice; a renewed term gets its own reminders", async () => {
    await chapter(names[0]!, 7, { suspendedAt: new Date() });
    await chapter(names[1]!, 7, { deletedAt: new Date() });
    await chapter(names[2]!, 7, { kind: "COMMON", seats: null });
    const waiting = await chapter(names[3]!, 7);
    await db.chapterRenewal.create({ data: { chapterId: waiting.id, termStart: new Date(iso(8)), termEnd: new Date(iso(371)), seats: 5, amountDue: 5000, amountReceived: 5000, paidOn: new Date(iso(-1)), reference: "NEFT 1", recordedBy: "x", status: "PENDING" } });
    const fine = await chapter(names[4]!, 7);
    expect((await sendRenewalReminders({ now: NOW, mail })).sent).toBe(1);
    expect((await db.chapterNotice.findMany({ where: { chapterId: fine.id } }))).toHaveLength(1);
    // renewed: the end date moves a year on, so next year's reminders are new rows
    await db.chapter.update({ where: { id: fine.id }, data: { endsOn: new Date(iso(365 + 30)) } });
    expect((await sendRenewalReminders({ now: new Date(NOW.getTime() + 365 * 86_400_000), mail })).sent).toBe(1);
    expect(await db.chapterNotice.count({ where: { chapterId: fine.id } })).toBe(2);
  });
  it("REM-04 a failed send is not recorded and is tried again; a blocked admin address is recorded as bounced and not retried; no admin address means nothing is sent", async () => {
    const c = await chapter(names[0]!, 7);
    const fail = async (): Promise<SendResult> => ({ ok: false, provider: "ses", reason: "unavailable" });
    expect((await sendRenewalReminders({ now: NOW, mail: fail })).sent).toBe(0);
    expect(await db.chapterNotice.count({ where: { chapterId: c.id } })).toBe(0);
    const blocked = async (m: EmailMessage): Promise<SendResult> => (m.to.email.startsWith("rma@") ? { ok: false, provider: "ses", reason: "suppressed" } : mail(m));
    await sendRenewalReminders({ now: NOW, mail: blocked });
    expect(await db.chapterNotice.findFirstOrThrow({ where: { chapterId: c.id } })).toMatchObject({ daysLeft: 7, bounced: true, providerMessageId: null });
    sentMail = [];
    await sendRenewalReminders({ now: NOW, mail });
    expect(sentMail).toHaveLength(0);
    await chapter(names[1]!, 7, { adminEmail: null });
    expect((await sendRenewalReminders({ now: NOW, mail })).sent).toBe(0);
  });
});
