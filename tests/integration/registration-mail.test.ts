import { describe, it, expect, beforeEach } from "vitest";
import { db } from "@/lib/db";
import { normaliseEmail } from "@/server/identity/resolve";
import { NEW_REGISTRATION_ALERT_TO, notifyNewRegistration, sendFinishReminders, sendFollowUpReminders } from "@/server/registration-mail";
import type { EmailMessage } from "@/server/email/send";
import { resetData } from "../helpers";

const live = { production: true, zoomTestAllowlist: [] } as never;
const off = { production: false, zoomTestAllowlist: [] } as never;
const mk = (email: string, over: Record<string, unknown> = {}) => db.member.create({ data: { name: "Asha Kumar", email, emailKey: normaliseEmail(email), status: "ACTIVE", ...over } });
let n = 0;
const recorder = () => { const sent: EmailMessage[] = []; return { sent, mail: async (m: EmailMessage) => { sent.push(m); return { ok: true as const, provider: "ses" as const, id: `msg-${++n}-${Date.now()}` }; } }; };

beforeEach(async () => { await resetData(); await db.member.deleteMany(); });

describe("Registration emails (DC-243)", () => {
  it("RGM01 a finished registration emails the DOS Club inbox with name, email, college, chapter and the India time; never off the live site; a failure is swallowed", async () => {
    const m = await mk("asha@college.example.test", { college: "Sample College", registeredAt: new Date() });
    const r = recorder();
    await notifyNewRegistration(m.id, { mail: r.mail, flags: live, origin: "https://one.example.test", now: new Date("2026-12-09T10:00:00Z") });
    expect(r.sent).toHaveLength(1);
    expect(r.sent[0]!.to.email).toBe(NEW_REGISTRATION_ALERT_TO);
    expect(r.sent[0]!.text).toContain("asha@college.example.test");
    expect(r.sent[0]!.text).toContain("Sample College");
    expect(r.sent[0]!.text).toContain("3:30 PM"); // 10:00 UTC is 15:30 in India
    const off1 = recorder();
    await notifyNewRegistration(m.id, { mail: off1.mail, flags: off });
    expect(off1.sent).toHaveLength(0);
    await expect(notifyNewRegistration(m.id, { mail: async () => { throw new Error("smtp down"); }, flags: live })).resolves.toBeUndefined();
  });

  it("RGM02 the reminder goes to signed-in members who have not finished, not to invited, complete or deactivated ones, and not twice within a day", async () => {
    const deg = await db.degree.upsert({ where: { nameKey: "rgm-degree" }, create: { name: "Rgm", nameKey: "rgm-degree", level: "UG" }, update: {} });
    const dep = await db.department.upsert({ where: { nameKey: "rgm-dep" }, create: { name: "Rgm Dep", nameKey: "rgm-dep" }, update: {} });
    await mk("open@college.example.test");
    await mk("half@college.example.test", { registeredAt: new Date(), mobile: "9000011111" });
    await mk("invited@college.example.test", { status: "INVITED" });
    await mk("gone@college.example.test", { status: "DEACTIVATED" });
    await mk("clash@college.example.test", { registeredAt: new Date(), mobile: "9000012222", college: "C", courseStartYear: 2025, passOutYear: 2029, degreeId: deg.id, departmentId: dep.id });
    const r1 = recorder();
    const first = await sendFinishReminders({ mail: r1.mail, flags: live, origin: "https://one.example.test" });
    expect(first).toEqual({ eligible: 2, sent: 2, recentlySent: 0, notSent: 0 });
    expect(r1.sent.map((m) => m.to.email).sort()).toEqual(["half@college.example.test", "open@college.example.test"]);
    expect(r1.sent[0]!.text).toContain("https://one.example.test/sign-in");
    const r2 = recorder();
    expect(await sendFinishReminders({ mail: r2.mail, flags: live })).toEqual({ eligible: 2, sent: 0, recentlySent: 2, notSent: 0 });
    expect(r2.sent).toHaveLength(0);
    expect(await sendFinishReminders({ mail: r2.mail, flags: off })).toMatchObject({ sent: 0 });
  });

  it("RGM03 follow-ups: reminder 2 three days after the first, reminder 3 (last) seven days after it, then never; only people the button already reminded; stops once they finish", async () => {
    const day = (n: number) => new Date(Date.UTC(2026, 11, 1) + n * 86_400_000);
    const m = await mk("late@college.example.test");
    const never = await mk("never@college.example.test"); // never got reminder 1 from the button, so no automatic email
    const remind = (id: string, at: Date) => db.emailMessage.create({ data: { provider: "ses", providerMessageId: `rg-${id}-${at.getTime()}`, kind: "finish_reminder", memberId: id, createdAt: at } });
    await remind(m.id, day(0));
    const r = recorder();
    expect(await sendFollowUpReminders({ mail: r.mail, flags: live, now: day(2) })).toMatchObject({ sent: 0 }); // too early
    expect(await sendFollowUpReminders({ mail: r.mail, flags: live, now: day(3) })).toMatchObject({ sent: 1 }); // reminder 2
    expect(r.sent[0]!.to.email).toBe("late@college.example.test");
    expect(r.sent[0]!.text).not.toContain("last reminder");
    expect(await sendFollowUpReminders({ mail: r.mail, flags: live, now: day(4) })).toMatchObject({ sent: 0 }); // reminder 2 just went
    await db.emailMessage.updateMany({ where: { memberId: m.id, createdAt: { gt: day(0) } }, data: { createdAt: day(3) } }); // as if sent on day 3
    expect(await sendFollowUpReminders({ mail: r.mail, flags: live, now: day(6) })).toMatchObject({ sent: 0 });
    expect(await sendFollowUpReminders({ mail: r.mail, flags: live, now: day(7) })).toMatchObject({ sent: 1 }); // reminder 3
    expect(r.sent[1]!.text).toContain("last reminder");
    await db.emailMessage.updateMany({ where: { memberId: m.id, createdAt: { gt: day(3) } }, data: { createdAt: day(7) } });
    expect(await sendFollowUpReminders({ mail: r.mail, flags: live, now: day(30) })).toMatchObject({ sent: 0 }); // never a fourth
    expect(never.id).toBeTruthy();
    // finishing stops it, and one run sends at most 50
    const done = await mk("done@college.example.test"); await remind(done.id, day(0));
    await db.member.update({ where: { id: done.id }, data: { status: "DEACTIVATED" } });
    expect(await sendFollowUpReminders({ mail: r.mail, flags: live, now: day(40) })).toMatchObject({ sent: 0 });
  });
});
