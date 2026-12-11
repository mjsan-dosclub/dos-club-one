import { describe, it, expect, beforeEach } from "vitest";
import { db } from "@/lib/db";
import { makeAdmin, resetData } from "../helpers";
import { getStudentActivity, getStudentActivityByEmail } from "@/server/student-activity";
import { importAttendance, setAdjustment } from "@/server/event-attendance";
import type { SessionAdmin } from "@/server/auth/session";

const asSession = (a: { id: string; email: string; name: string; role: SessionAdmin["role"] }): SessionAdmin => ({ id: a.id, email: a.email, name: a.name, role: a.role, totpEnabled: true, canExport: false });
let su: SessionAdmin;
beforeEach(async () => {
  await resetData();
  for (const m of [db.osfAttendanceAudit, db.osfAttendanceOverrides, db.osfAttendanceParticipants, db.osfAttendanceTasks, db.osfAttendanceSyncs, db.osfZoomRegistrationJobs, db.osfEpisodeRegistrations, db.osfStudents, db.osfEpisodes]) await (m as unknown as { deleteMany: () => Promise<unknown> }).deleteMany();
  su = asSession((await makeAdmin("SUPER_ADMIN")).admin);
});

describe("student activity profile (OSF StudentActivityPage)", () => {
  it("CON01 shows the contact, every event they registered for with attendance, and a summary", async () => {
    const s = await db.osfStudents.create({ data: { email: "asha@example.test", full_name: "Asha", college: "Alpha College", year_of_study: "3rd Year", whatsapp_number: "+919000011111", country_code: "+91" } });
    const mk = (n: number, date: string) => db.osfEpisodes.create({ data: { episode_number: n, title: `Ep ${n}`, event_date: new Date(`${date}T00:00:00Z`), event_time: "7:00 PM - 8:00 PM", presenter_name: "P" } });
    const e1 = await mk(19, "2026-11-20"), e2 = await mk(20, "2026-11-27"), e3 = await mk(21, "2026-12-04");
    for (const e of [e1, e2, e3]) await db.osfEpisodeRegistrations.create({ data: { episode_id: e.id, student_id: s.id } });
    await importAttendance(e1.id, { csv: "Name,User Email,Duration (Minutes)\nAsha,asha@example.test,45", meeting_uuid: "u1", report_complete: true }, su);
    await importAttendance(e2.id, { csv: "Name,User Email,Duration (Minutes)\nAsha,asha@example.test,15", meeting_uuid: "u2", report_complete: true }, su);
    const a = (await getStudentActivity(s.id, su))!;
    expect(a.student).toMatchObject({ full_name: "Asha", email: "asha@example.test", college: "Alpha College" });
    expect(a.events.map((e) => [e.episode_number, e.attendance_status])).toEqual([[21, "not_synced"], [20, "partial"], [19, "present"]]); // newest first
    expect(a.summary).toMatchObject({ registrations: 3, attended: 2, present: 1, partial: 1, not_synced: 1 });
    expect(a.summary.zoom_minutes).toBe(60);
    // an adjustment shows as such and counts
    const reg = await db.osfEpisodeRegistrations.findFirstOrThrow({ where: { episode_id: e2.id, student_id: s.id } });
    await setAdjustment(e2.id, reg.id, "present", "Joined from a second device", su);
    const b = (await getStudentActivity(s.id, su))!;
    expect(b.events.find((e) => e.episode_number === 20)).toMatchObject({ attendance_status: "present", manually_adjusted: true });
    expect(b.summary.present).toBe(2);
  });
  it("CON02 an unknown contact is not found, and only a Super Admin may look", async () => {
    expect(await getStudentActivity(999999, su)).toBeNull();
    const admin = asSession((await makeAdmin("ADMIN")).admin);
    await expect(getStudentActivity(1, admin)).rejects.toMatchObject({ status: 403 });
  });
  it("CON03 a member's activity is found by their sign-in email in any letter case; no contact or an unknown email gives null; only a Super Admin may look", async () => {
    const s = await db.osfStudents.create({ data: { email: "Meena@Example.test", full_name: "Meena" } });
    const e = await db.osfEpisodes.create({ data: { episode_number: 30, title: "Ep 30", event_date: new Date("2026-12-04T00:00:00Z"), event_time: "7:00 PM - 8:00 PM", presenter_name: "M" } });
    await db.osfEpisodeRegistrations.create({ data: { episode_id: e.id, student_id: s.id } });
    const a = await getStudentActivityByEmail("  meena@example.TEST ", su);
    expect(a?.student.id).toBe(s.id);
    expect(a?.summary.registrations).toBe(1);
    expect(await getStudentActivityByEmail("nobody@example.test", su)).toBeNull();
    expect(await getStudentActivityByEmail("", su)).toBeNull();
    const admin = asSession((await makeAdmin("ADMIN")).admin);
    await expect(getStudentActivityByEmail("meena@example.test", admin)).rejects.toMatchObject({ status: 403 });
  });
});
