import { describe, it, expect, beforeEach } from "vitest";
import { db } from "@/lib/db";
import { makeAdmin, resetData } from "../helpers";
import { attendanceCsv, attendanceReport, importAttendance, manualMatch, reviewDuplicate, setAdjustment } from "@/server/event-attendance";
import type { SessionAdmin } from "@/server/auth/session";

const asSession = (a: { id: string; email: string; name: string; role: SessionAdmin["role"] }): SessionAdmin => ({ id: a.id, email: a.email, name: a.name, role: a.role, totpEnabled: true, canExport: false });
let su: SessionAdmin;
let episodeId: number;
const regs: Record<string, number> = {};

beforeEach(async () => {
  await resetData();
  for (const m of [db.osfAttendanceAudit, db.osfAttendanceOverrides, db.osfAttendanceParticipants, db.osfAttendanceTasks, db.osfAttendanceSyncs, db.osfZoomRegistrationJobs, db.osfEpisodeRegistrations, db.osfStudents, db.osfEpisodes]) await (m as unknown as { deleteMany: () => Promise<unknown> }).deleteMany();
  su = asSession((await makeAdmin("SUPER_ADMIN")).admin);
  episodeId = (await db.osfEpisodes.create({ data: { episode_number: 20, title: "Git for Teams", event_date: new Date("2026-11-27T00:00:00Z"), event_time: "7:00 PM - 8:00 PM", presenter_name: "Ravi" } })).id;
  for (const [k, name, college] of [["asha", "Asha", "Alpha College"], ["ravi", "Ravi", "Beta College"], ["meena", "Meena", "Alpha College"], ["noshow", "Noshow", "Beta College"], ["short", "Short", "Beta College"]] as const) {
    const s = await db.osfStudents.create({ data: { email: `${k}@example.test`, full_name: name, college, whatsapp_number: `+9190000${k.length}${Math.floor(Math.random() * 1e4)}` } });
    regs[k] = (await db.osfEpisodeRegistrations.create({ data: { episode_id: episodeId, student_id: s.id } })).id;
  }
});

const csv = "Name,User Email,Duration (Minutes)\nAsha,asha@example.test,45\nRavi,ravi@example.test,32\nMeena,meena@example.test,15\nShort,short@example.test,4\nGuest,guest@example.test,50";
const importIt = (over: Record<string, unknown> = {}) => importAttendance(episodeId, { csv, meeting_uuid: "uuid-1", report_complete: true, threshold_minutes: 30, provider: "zoom", ...over }, su);

describe("attendance page data (OSF AttendanceTool)", () => {
  it("ATD10 a complete report gives Present, Partial and Absent by the SCOPE rules; guests are unmatched; counts add up", async () => {
    await importIt();
    const r = await attendanceReport(episodeId, {}, su);
    const by = Object.fromEntries(r.data.map((x) => [x.full_name, x]));
    expect(by.Asha).toMatchObject({ status: "present", minutes: 45, sessions: 1 });
    expect(by.Ravi!.status).toBe("present");
    expect(by.Meena!.status).toBe("partial");
    expect(by.Short!.status).toBe("absent"); // 4 minutes
    expect(by.Noshow).toMatchObject({ status: "absent", joined: false }); // no evidence, report complete
    expect(r.counts).toEqual({ present: 2, partial: 1, absent: 2 });
    expect(r.unmatched.map((u) => u.name)).toEqual(["Guest"]);
    expect(r.sync).toMatchObject({ threshold_minutes: 30, report_complete: true, source: "zoom_csv" });
  });
  it("ATD11 before any report everyone is Not synced; an incomplete report does not mark missing students absent", async () => {
    expect((await attendanceReport(episodeId, {}, su)).counts).toEqual({ not_synced: 5 });
    await importIt({ report_complete: false });
    const r = await attendanceReport(episodeId, {}, su);
    expect(r.data.find((x) => x.full_name === "Noshow")!.status).toBe("not_synced");
  });
  it("ATD12 filters, sort and pages work; the minimum minutes can be changed per episode", async () => {
    await importIt();
    expect((await attendanceReport(episodeId, { status: "present" }, su)).total).toBe(2);
    expect((await attendanceReport(episodeId, { college: "beta" }, su)).total).toBe(3);
    expect((await attendanceReport(episodeId, { joined: "no" }, su)).data.map((x) => x.full_name)).toEqual(["Noshow"]);
    expect((await attendanceReport(episodeId, { sort: "minutes_desc", page_size: "2" }, su)).data.map((x) => x.full_name)).toEqual(["Asha", "Ravi"]);
    expect((await attendanceReport(episodeId, { sort: "status_asc" }, su)).data.map((x) => x.status)).toEqual(["present", "present", "partial", "absent", "absent"]);
    expect((await attendanceReport(episodeId, { sort: "joined_asc", page_size: "1" }, su)).data[0]!.joined).toBe(false);
    expect((await attendanceReport(episodeId, { sort: "sessions_desc", page_size: "1" }, su)).data[0]!.sessions).toBe(1);
    await importIt({ threshold_minutes: 40 });
    expect((await attendanceReport(episodeId, {}, su)).data.find((x) => x.full_name === "Ravi")!.status).toBe("partial"); // 32 < 40
  });
  it("ATD13 a different meeting instance is refused once one is saved; a wrong CSV is refused with a clear message", async () => {
    await importIt();
    await expect(importIt({ meeting_uuid: "uuid-2" })).rejects.toMatchObject({ status: 409 });
    await expect(importIt({ csv: "Name\nA" })).rejects.toMatchObject({ status: 400 });
    await expect(importIt({ meeting_uuid: "" })).rejects.toThrow();
  });
});

describe("matching, duplicates and adjustments", () => {
  it("ATD14 an unmatched guest can be linked to a registration; time is added; the link survives a re-import", async () => {
    await importIt();
    const guest = (await attendanceReport(episodeId, {}, su)).unmatched[0]!;
    await manualMatch(episodeId, guest.id, regs.noshow!, su);
    expect((await attendanceReport(episodeId, {}, su)).data.find((x) => x.full_name === "Noshow")).toMatchObject({ status: "present", minutes: 50 });
    await importIt(); // same report again
    const again = await attendanceReport(episodeId, {}, su);
    expect(again.unmatched).toEqual([]);
    expect(again.data.find((x) => x.full_name === "Noshow")!.status).toBe("present");
    await expect(manualMatch(episodeId, guest.id, 999999, su)).rejects.toMatchObject({ status: 404 });
  });
  it("ATD15 an unresolved record can be excluded as a duplicate with a reason, and restored; linked records cannot", async () => {
    await importIt({ csv: csv + "\nGuest,guest2@example.test,50" });
    const r = await attendanceReport(episodeId, {}, su);
    expect(r.unmatched).toHaveLength(2);
    const [a, b] = r.unmatched;
    await expect(reviewDuplicate(episodeId, { participantId: a!.id, targetId: b!.id, action: "exclude", reason: "x" }, su)).rejects.toMatchObject({ status: 400 });
    await reviewDuplicate(episodeId, { participantId: a!.id, targetId: b!.id, action: "exclude", reason: "Same person rejoined" }, su);
    const after = await attendanceReport(episodeId, {}, su);
    expect(after.unmatched).toHaveLength(1);
    expect(after.excluded_duplicates[0]).toMatchObject({ id: a!.id, review_note: "Same person rejoined" });
    await reviewDuplicate(episodeId, { participantId: a!.id, action: "restore", reason: "Not the same person" }, su);
    expect((await attendanceReport(episodeId, {}, su)).unmatched).toHaveLength(2);
    const linked = (await attendanceReport(episodeId, {}, su)).participant_options.find((p) => p.registration_id !== null)!;
    await expect(reviewDuplicate(episodeId, { participantId: linked.id, targetId: a!.id, action: "exclude", reason: "no good" }, su)).rejects.toMatchObject({ status: 409 });
  });
  it("ATD16 an adjustment needs a reason, wins over Zoom evidence, can be cleared, and is written to the audit history", async () => {
    await importIt();
    await expect(setAdjustment(episodeId, regs.short!, "present", "ok", su)).rejects.toMatchObject({ status: 400 });
    await expect(setAdjustment(episodeId, regs.short!, "excellent", "Reason text", su)).rejects.toMatchObject({ status: 400 });
    await setAdjustment(episodeId, regs.short!, "present", "Joined on a second device", su);
    const row = (await attendanceReport(episodeId, {}, su)).data.find((x) => x.full_name === "Short")!;
    expect(row).toMatchObject({ status: "present", override_status: "present", override_note: "Joined on a second device" });
    await setAdjustment(episodeId, regs.short!, "clear", "Back to Zoom evidence", su);
    expect((await attendanceReport(episodeId, {}, su)).data.find((x) => x.full_name === "Short")!.status).toBe("absent");
    const audit = (await attendanceReport(episodeId, {}, su)).audit.map((a) => a.action);
    expect(audit.filter((a) => a === "override")).toHaveLength(2);
    await expect(setAdjustment(episodeId, 999999, "present", "Reason text", su)).rejects.toMatchObject({ status: 404 });
  });
});

describe("downloads and access", () => {
  it("ATD17 the attendance CSV follows the filters and neutralises formula cells", async () => {
    await db.osfStudents.update({ where: { email: "asha@example.test" }, data: { full_name: "=SUM(1+1)" } });
    await importIt();
    const all = await attendanceCsv(episodeId, {}, su);
    expect(all.split("\r\n")[0]).toBe("Name,Email,College,Registered (IST),Minutes,Sessions,Status,Adjustment,Reason");
    expect(all).toContain("'=SUM(1+1)");
    expect((await attendanceCsv(episodeId, { status: "partial" }, su)).trim().split("\r\n")).toHaveLength(2);
  });
  it("ATD18 only a Super Admin can see or change attendance", async () => {
    const admin = asSession((await makeAdmin("ADMIN")).admin);
    await expect(attendanceReport(episodeId, {}, admin)).rejects.toMatchObject({ status: 403 });
    await expect(importAttendance(episodeId, { csv, meeting_uuid: "u" }, admin)).rejects.toMatchObject({ status: 403 });
    await expect(setAdjustment(episodeId, regs.asha!, "present", "Reason text", admin)).rejects.toMatchObject({ status: 403 });
    await expect(attendanceReport(424242, {}, su)).rejects.toMatchObject({ status: 404 });
  });
});
