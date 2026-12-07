import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { GET as checkRoute } from "@/app/api/passport/check/[id]/route";
import { normaliseEmail } from "@/server/identity/resolve";
import { checkPassport, ensurePassportCard, getPassport, savePassportChoices } from "@/server/passport";
import { buildPassportPdf } from "@/server/passport-pdf";
import { bulkStudents, call, resetData, seedMasters } from "../helpers";

const NOW = new Date("2026-12-05T10:00:00Z");
const checkGET = checkRoute as unknown as Parameters<typeof call<{ id: string }>>[0];
let n = 0;

async function member(over: Record<string, unknown> = {}) {
  n++;
  const email = `psp${n}@example.test`;
  return db.member.create({
    data: { name: `Pat ${n}`, email, emailKey: normaliseEmail(email), status: "ACTIVE", registeredAt: new Date(), activatedAt: new Date("2026-12-04T00:00:00Z"), mobile: `+9190000${String(30000 + n)}`, yearOfStudy: "3rd year", courseStartYear: 2024, passOutYear: 2028, ...over },
  });
}

/** A student record linked to the member, with the pieces the Passport asks for. */
async function withStudent(memberId: string, opts: { linkedin?: boolean; github?: boolean; skill?: boolean; degree?: boolean } = {}) {
  const m = await seedMastersOnce();
  await bulkStudents(m, 1, () => ({ studentCode: `DOS-2026-9${String(n).padStart(4, "0")}`, email: `stu${n}@example.test`, phone: `+9190000${String(40000 + n)}`, linkedinUrl: opts.linkedin === false ? null : "https://www.linkedin.com/in/sample", githubUrl: opts.github === false ? null : "https://github.com/sample" }));
  const st = await db.student.findFirstOrThrow({ where: { email: `stu${n}@example.test` } });
  if (opts.skill !== false) await db.studentSkill.create({ data: { studentId: st.id, skillCode: "ARCH", selfLevel: 2 } });
  const degree = opts.degree === false ? {} : { degreeId: m.degree.id, departmentId: m.cse.id };
  await db.member.update({ where: { id: memberId }, data: { studentId: st.id, ...degree } });
  return st;
}
let masters: Awaited<ReturnType<typeof seedMasters>> | null = null;
async function seedMastersOnce() {
  if (!masters) masters = await seedMasters();
  return masters;
}

/** A session the member attended for `seconds`, with the speaker on the event. */
async function attended(memberId: string, seconds: number, num: number, opts: { certificate?: boolean } = {}) {
  const email = (await db.member.findUniqueOrThrow({ where: { id: memberId } })).email;
  const contact = (await db.osfStudents.findFirst({ where: { email } })) ?? (await db.osfStudents.create({ data: { email, full_name: "Pat" } }));
  const e = await db.osfEpisodes.create({ data: { episode_number: num, title: `Session ${num}`, certificate_title: `Session ${num} certificate`, event_date: new Date(`2026-11-${String(10 + num).padStart(2, "0")}T00:00:00Z`), event_time: "7:00 PM - 8:00 PM", event_mode: "Online", presenter_name: "Sample Speaker", presenter_designation: "Software Engineer", is_active: true } });
  const reg = await db.osfEpisodeRegistrations.create({ data: { student_id: contact.id, episode_id: e.id } });
  const start = Date.parse(`2026-11-${String(10 + num).padStart(2, "0")}T13:30:00Z`);
  await db.osfAttendanceParticipants.create({ data: { id: `pp${memberId.slice(0, 6)}${num}`, episode_id: e.id, registration_id: reg.id, join_time: new Date(start), leave_time: new Date(start + seconds * 1000), duration_seconds: seconds, name: "Pat", match_method: "email" } as never });
  await db.osfAttendanceSyncs.create({ data: { episode_id: e.id, report_complete: true, threshold_minutes: 40 } as never }).catch(() => {});
  if (opts.certificate !== false && seconds >= 2400) {
    await db.certificate.create({ data: { certificateId: `OSF-AAAA-BBBB-${String(num).padStart(4, "2")}`, memberId, episodeId: e.id, episodeNumber: num, recipientName: "PAT", certificateTitle: `Session ${num} certificate`, sessionDate: new Date(`2026-11-${String(10 + num).padStart(2, "0")}T00:00:00Z`), seconds } });
  }
  return e;
}

beforeEach(async () => {
  await resetData();
  masters = null;
  n = 0;
  await db.certificate.deleteMany();
  await db.passportCard.deleteMany();
  await db.memberZing.deleteMany();
  await db.memberSession.deleteMany();
  await db.invite.deleteMany();
  await db.identityLink.deleteMany();
  await db.member.deleteMany();
  await db.chapter.deleteMany({ where: { kind: "COLLEGE" } });
  for (const m of [db.osfAttendanceAudit, db.osfAttendanceOverrides, db.osfAttendanceParticipants, db.osfAttendanceTasks, db.osfAttendanceSyncs, db.osfZoomRegistrationJobs, db.osfEpisodeRegistrations, db.osfEpisodeSpeakers, db.osfHallOfFame, db.osfEpisodes, db.osfSpeakers, db.osfStudents]) await (m as unknown as { deleteMany: () => Promise<unknown> }).deleteMany();
});
afterEach(async () => {
  await db.certificate.deleteMany();
});

describe("Passport (boards 86 to 88)", () => {
  it("PSP-05 each student gets one Passport ID, made once and kept; two students never share one", async () => {
    const a = await member();
    const b = await member();
    const first = await ensurePassportCard(a.id);
    const again = await ensurePassportCard(a.id);
    const other = await ensurePassportCard(b.id);
    expect(again.passportId).toBe(first.passportId);
    expect(other.passportId).not.toBe(first.passportId);
    expect(await db.passportCard.count()).toBe(2);
    await expect(db.passportCard.create({ data: { memberId: b.id, passportId: first.passportId } })).rejects.toThrow(); // a used ID is never reused
  });

  it("PSP-06 only sessions of 40 minutes or more are listed; shorter ones and missing records show nothing, never Absent", async () => {
    const m = await member();
    await attended(m.id, 2400, 1); // exactly 40 minutes: shown
    await attended(m.id, 2399, 2); // 39:59: not shown
    await attended(m.id, 600, 3); // partial: not shown
    const registeredOnly = await db.osfEpisodes.create({ data: { episode_number: 4, title: "Never joined", event_date: new Date("2026-11-20T00:00:00Z"), event_time: "7:00 PM - 8:00 PM", event_mode: "Online", is_active: true } });
    const contact = await db.osfStudents.findFirstOrThrow({});
    await db.osfEpisodeRegistrations.create({ data: { student_id: contact.id, episode_id: registeredOnly.id } });
    const p = await getPassport(m.id, NOW);
    expect(p.sessions.map((s) => s.title)).toEqual(["EP 1 · Session 1"]);
    expect(JSON.stringify(p.sessions)).not.toMatch(/Absent|Partial|Pending/i);
    expect(p.counters.sessions).toBe(1);
  });

  it("PSP-07 email and mobile are off until the student switches them on; LinkedIn and GitHub are always there", async () => {
    const m = await member();
    await withStudent(m.id);
    const before = await getPassport(m.id, NOW);
    expect(before.contact.email.shown).toBe(false);
    expect(before.contact.mobile.shown).toBe(false);
    expect(before.contact.linkedin).toBe("https://www.linkedin.com/in/sample");
    expect(before.contact.github).toBe("https://github.com/sample");
    await savePassportChoices(m.id, { showEmail: true, showMobile: false });
    const after = await getPassport(m.id, NOW);
    expect(after.contact.email.shown).toBe(true);
    expect(after.contact.mobile.shown).toBe(false);
    await expect(savePassportChoices(m.id, { showEmail: true, showMobile: false, hideSkills: true })).rejects.toThrow();
  });

  it("PSP-08 LinkedIn and GitHub are required: without them the checklist is open and the PDF stays locked", async () => {
    const m = await member();
    await withStudent(m.id, { linkedin: false, github: false });
    await attended(m.id, 3000, 1);
    const p = await getPassport(m.id, NOW);
    const open = p.checklist.filter((s) => !s.done).map((s) => s.key);
    expect(open).toEqual(["linkedin", "github"]);
    expect(p.canDownload).toBe(false);
    expect(p.checklist.every((s) => s.href.startsWith("/"))).toBe(true); // each open step has an "Add now" link
  });

  it("PSP-09 the PDF is locked until Education, Key skills, LinkedIn, GitHub and one certificate are done, then it downloads", async () => {
    const m = await member();
    await withStudent(m.id, { skill: false });
    await expect(buildPassportPdf(m.id, NOW)).rejects.toMatchObject({ status: 409 });
    await db.studentSkill.create({ data: { studentId: (await db.student.findFirstOrThrow({})).id, skillCode: "ARCH", selfLevel: 2 } });
    await expect(buildPassportPdf(m.id, NOW)).rejects.toMatchObject({ status: 409 }); // still no session certificate
    await attended(m.id, 3000, 1);
    const pdf = await buildPassportPdf(m.id, NOW);
    expect(Buffer.from(pdf.bytes).subarray(0, 5).toString()).toBe("%PDF-");
    const card = await db.passportCard.findUniqueOrThrow({ where: { memberId: m.id } });
    expect(pdf.fileName).toBe(`DOS-Club-Passport-${card.passportId}.pdf`);
    expect(pdf.text).toContain(card.passportId);
    expect(pdf.text.join(" ")).toMatch(/Issued \d{1,2} \w{3} \d{4}/); // issue date on every copy
  });

  it("PSP-10 the public check shows only the status, the ID and the issue date", async () => {
    const m = await member();
    const card = await ensurePassportCard(m.id);
    const r = await call(checkGET, { params: { id: card.passportId }, ip: "10.9.9.1" });
    expect(r.status).toBe(200);
    expect(Object.keys(r.json).sort()).toEqual(["issuedAt", "passportId", "status"]);
    expect(r.json.status).toBe("active");
    const text = JSON.stringify(r.json);
    expect(text).not.toContain(m.name);
    expect(text).not.toContain(m.email);
    const miss = await call(checkGET, { params: { id: "DOSCLUB-PASS-AAAA-BBBB" }, ip: "10.9.9.1" });
    expect(miss.status).toBe(404);
    const junk = await call(checkGET, { params: { id: "../etc/passwd" }, ip: "10.9.9.1" });
    expect(junk.status).toBe(404);
  });

  it("PSP-11 expired and deactivated are read live each time, and a PDF is refused for both", async () => {
    const chapter = await db.chapter.create({ data: { kind: "COLLEGE", name: "Sample College", seats: 10, startsOn: new Date("2025-11-14T00:00:00Z"), endsOn: new Date("2026-11-14T00:00:00Z") } });
    const m = await member({ chapterId: chapter.id });
    await withStudent(m.id);
    await attended(m.id, 3000, 1);
    const card = await ensurePassportCard(m.id);
    expect(await checkPassport(card.passportId, "10.9.9.2", NOW)).toMatchObject({ state: "found", status: "expired" });
    await expect(buildPassportPdf(m.id, NOW)).rejects.toMatchObject({ status: 403 });
    await db.chapter.update({ where: { id: chapter.id }, data: { endsOn: new Date("2027-11-14T00:00:00Z") } });
    expect(await checkPassport(card.passportId, "10.9.9.2", NOW)).toMatchObject({ status: "active" });
    await db.member.update({ where: { id: m.id }, data: { status: "DEACTIVATED", deactivatedAt: new Date() } });
    expect(await checkPassport(card.passportId, "10.9.9.2", NOW)).toMatchObject({ status: "deactivated" });
    await expect(buildPassportPdf(m.id, NOW)).rejects.toMatchObject({ status: 403 });
  });

  it("PSP-14 a student not kept at their college's renewal (expiresOn passed) reads Expired on the public check", async () => {
    const m = await member({ expiresOn: new Date("2026-12-01T00:00:00Z") });
    const card = await ensurePassportCard(m.id);
    expect(await checkPassport(card.passportId, "10.9.9.4", NOW)).toMatchObject({ state: "found", status: "expired" });
    await db.member.update({ where: { id: m.id }, data: { expiresOn: new Date("2026-12-20T00:00:00Z") } });
    expect(await checkPassport(card.passportId, "10.9.9.4", NOW)).toMatchObject({ status: "active" });
  });

  it("PSP-12 lookups are rate-limited", async () => {
    const m = await member();
    const card = await ensurePassportCard(m.id);
    let limited = 0;
    for (let i = 0; i < 40; i++) if ((await checkPassport(card.passportId, "10.9.9.3", NOW)).state === "limited") limited++;
    expect(limited).toBe(10); // 30 per minute per address
    expect((await checkPassport(card.passportId, "10.9.9.4", NOW)).state).toBe("found"); // another address is not affected
  });

  it("PSP-13 the PDF has no Discord, no hackathon matching, no marks or minutes, and shows a speaker by name and designation only", async () => {
    const m = await member();
    await withStudent(m.id);
    await attended(m.id, 3000, 1);
    await db.memberZing.create({ data: { memberId: m.id, discord: "pat#1234", skills: "matching skills", city: "Chennai", linkedin: "https://linkedin.com/in/other" } });
    const pdf = await buildPassportPdf(m.id, NOW);
    const all = pdf.text.join(" ");
    expect(all).not.toMatch(/pat#1234|discord|matching skills|hackathon match|reported by/i);
    expect(all).not.toMatch(/3000|\b50 min/i); // no attendance minutes
    expect(all).toContain("Sample Speaker, Software Engineer");
    expect(all).not.toContain("pat1@example.test"); // email is off by default
    await savePassportChoices(m.id, { showEmail: true, showMobile: true });
    const on = (await buildPassportPdf(m.id, NOW)).text.join(" ");
    expect(on).toContain(m.email);
    expect(on).toContain(m.mobile!);
  });
});
