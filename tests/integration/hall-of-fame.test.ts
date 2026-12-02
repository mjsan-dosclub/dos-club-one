import { describe, it, expect, beforeEach } from "vitest";
import { db } from "@/lib/db";
import { makeAdmin, resetData } from "../helpers";
import { deleteAward, getHallOfFame, saveAward } from "@/server/hall-of-fame";
import { importAttendance } from "@/server/event-attendance";
import type { SessionAdmin } from "@/server/auth/session";

const asSession = (a: { id: string; email: string; name: string; role: SessionAdmin["role"] }): SessionAdmin => ({ id: a.id, email: a.email, name: a.name, role: a.role, totpEnabled: true, canExport: false });
let su: SessionAdmin, ep: number;
const regs: Record<string, number> = {};

beforeEach(async () => {
  await resetData();
  for (const m of [db.osfHallOfFame, db.osfAttendanceAudit, db.osfAttendanceOverrides, db.osfAttendanceParticipants, db.osfAttendanceTasks, db.osfAttendanceSyncs, db.osfZoomRegistrationJobs, db.osfEpisodeRegistrations, db.osfStudents, db.osfEpisodes]) await (m as unknown as { deleteMany: () => Promise<unknown> }).deleteMany();
  su = asSession((await makeAdmin("SUPER_ADMIN")).admin);
  ep = (await db.osfEpisodes.create({ data: { episode_number: 20, title: "Git for Teams", event_date: new Date("2026-11-27T00:00:00Z"), event_time: "7:00 PM - 8:00 PM", presenter_name: "R" } })).id;
  let t = 0;
  for (const [k, name, adminAdded] of [["early", "Early Bird", false], ["admin", "Admin Added", true], ["long", "Long Stay", false]] as const) {
    const s = await db.osfStudents.create({ data: { email: `${k}@example.test`, full_name: name, college: `${name} College` } });
    regs[k] = (await db.osfEpisodeRegistrations.create({ data: { episode_id: ep, student_id: s.id, registered_at: new Date(Date.UTC(2026, 10, 20, 10, t++)), ...(adminAdded ? { added_by_admin_id: 1 } : {}) } })).id;
  }
});

describe("hall of fame for one event (OSF hall-of-fame.js)", () => {
  it("HOF01 suggests the earliest registration (admin-added ones never count) and the longest stay; most interactive is always chosen by the admin", async () => {
    await db.osfEpisodeRegistrations.update({ where: { id: regs.admin! }, data: { registered_at: new Date(Date.UTC(2026, 10, 19, 9, 0)) } }); // earliest, but admin-added
    await importAttendance(ep, { csv: "Name,User Email,Duration (Minutes)\nEarly Bird,early@example.test,35\nLong Stay,long@example.test,62", meeting_uuid: "u1", report_complete: true }, su);
    const h = await getHallOfFame(ep, su);
    expect(h.suggestions.first_to_register).toMatchObject({ registration_id: regs.early, display_name: "Early Bird", college: "Early Bird College" });
    expect(h.suggestions.first_to_register!.stat).toMatch(/^Registered .* IST$/);
    expect(h.suggestions.stayed_longest).toMatchObject({ registration_id: regs.long, stat: "62 min on the call" });
    expect(h.suggestions.most_interactive).toBeNull();
    expect(h.attendees.map((a) => a.full_name)).toEqual(["Admin Added", "Early Bird", "Long Stay"]);
    expect(h.awards).toEqual([]);
  });
  it("HOF02 an award is saved for a student registered to this event; saving again updates it; consent is needed to publish", async () => {
    await saveAward(ep, "first_to_register", { registration_id: regs.early, display_name: "Early Bird", college: "Early Bird College", stat: "Registered 20 Nov, 3:30 PM IST", consent_confirmed: false, is_published: false }, su);
    await expect(saveAward(ep, "first_to_register", { registration_id: regs.early, display_name: "Early Bird", is_published: true, consent_confirmed: false }, su)).rejects.toMatchObject({ status: 400 });
    await saveAward(ep, "first_to_register", { registration_id: regs.early, display_name: "Early B.", consent_confirmed: true, is_published: true }, su);
    const h = await getHallOfFame(ep, su);
    expect(h.awards).toHaveLength(1);
    expect(h.awards[0]).toMatchObject({ award: "first_to_register", display_name: "Early B.", consent_confirmed: true, is_published: true, registration_id: regs.early });
    const other = await db.osfEpisodes.create({ data: { episode_number: 21, title: "x", event_date: new Date("2026-12-04T00:00:00Z"), event_time: "7:00 PM - 8:00 PM", presenter_name: "R" } });
    await expect(saveAward(other.id, "stayed_longest", { registration_id: regs.long, display_name: "X" }, su)).rejects.toMatchObject({ status: 400 }); // not registered to that event
  });
  it("HOF03 text limits follow OSF; a photo is kept unless sent; an unknown award or event is refused; delete removes it", async () => {
    const ok = { registration_id: regs.long, display_name: "Long Stay", consent_confirmed: true };
    await expect(saveAward(ep, "stayed_longest", { ...ok, display_name: "" }, su)).rejects.toThrow();
    await expect(saveAward(ep, "stayed_longest", { ...ok, display_name: "n".repeat(121) }, su)).rejects.toThrow();
    await expect(saveAward(ep, "stayed_longest", { ...ok, college: "c".repeat(161) }, su)).rejects.toThrow();
    await expect(saveAward(ep, "stayed_longest", { ...ok, stat: "s".repeat(81) }, su)).rejects.toThrow();
    await expect(saveAward(ep, "stayed_longest", { ...ok, photo_url: "http://insecure.test/p.jpg" }, su)).rejects.toThrow();
    await expect(saveAward(ep, "best_dressed" as never, ok, su)).rejects.toMatchObject({ status: 400 });
    await expect(saveAward(424242, "stayed_longest", ok, su)).rejects.toMatchObject({ status: 404 });
    await saveAward(ep, "stayed_longest", { ...ok, photo_url: "https://proj.supabase.co/storage/v1/object/public/event-media/events/profile-1.webp" }, su);
    await saveAward(ep, "stayed_longest", { ...ok, stat: "62 min on the call" }, su); // photo not sent: kept
    expect((await getHallOfFame(ep, su)).awards[0]).toMatchObject({ stat: "62 min on the call", photo_url: expect.stringContaining("profile-1.webp") });
    await saveAward(ep, "stayed_longest", { ...ok, photo_url: "" }, su); // empty: removed
    expect((await getHallOfFame(ep, su)).awards[0]!.photo_url).toBeNull();
    await deleteAward(ep, "stayed_longest", su);
    expect((await getHallOfFame(ep, su)).awards).toEqual([]);
  });
  it("HOF04 only a Super Admin can read or change it", async () => {
    const admin = asSession((await makeAdmin("ADMIN")).admin);
    await expect(getHallOfFame(ep, admin)).rejects.toMatchObject({ status: 403 });
    await expect(saveAward(ep, "stayed_longest", { display_name: "X" }, admin)).rejects.toMatchObject({ status: 403 });
    await expect(deleteAward(ep, "stayed_longest", admin)).rejects.toMatchObject({ status: 403 });
  });
});
