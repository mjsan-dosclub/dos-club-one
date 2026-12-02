// DEV ONLY: fill one student with sample data in every Skills and Events area, so the screens can be tried end to end.
// Usage: npx tsx scripts/dev-sample-student.ts student@example.test "Student Name"
// Refuses to run against a non-local DATABASE_URL (CLAUDE.md section 7). Safe to run again: it replaces the sample rows it made.
import { newCertificateId } from "../src/lib/certificate";
import { normaliseEmail } from "../src/server/identity/resolve";
import { ensureStudentForMember } from "../src/server/member-student";
import { scriptClient } from "../prisma/client-for-scripts";

const DAY = 86_400_000;

async function main() {
  if (!/@(localhost|127\.0\.0\.1)[:/]/.test(process.env.DATABASE_URL ?? "")) throw new Error("dev-sample-student refuses to run against a non-local DATABASE_URL");
  const [email, name = "Sample Student"] = process.argv.slice(2);
  if (!email || !email.includes("@")) throw new Error('Usage: npx tsx scripts/dev-sample-student.ts student@example.test "Student Name"');
  const db = scriptClient();

  // Last Friday (today if it is Friday and the session is over is not assumed: always a full week-day in the past) and the Monday of that week.
  const now = new Date();
  const today = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const back = ((today.getUTCDay() - 5 + 7) % 7) || 7;
  const friday = new Date(today.getTime() - back * DAY);
  const monday = new Date(friday.getTime() - 4 * DAY);
  const ym = (d: Date) => d.toISOString().slice(0, 7);
  const ymd = friday.toISOString().slice(0, 10);

  // Member, active, with a complete profile.
  const degree = (await db.degree.findFirst({ orderBy: { name: "asc" } })) ?? (await db.degree.create({ data: { name: "B.E.", nameKey: "b.e.", level: "UG" } }));
  const department = (await db.department.findFirst({ orderBy: { name: "asc" } })) ?? (await db.department.create({ data: { name: "Computer Science", nameKey: "computer science" } }));
  const emailKey = normaliseEmail(email);
  const data = {
    name, email, emailKey, status: "ACTIVE" as const, mobile: "9000077" + String(Math.abs(hash(email)) % 1000).padStart(3, "0"), yearOfStudy: "3rd year", college: "Sample College of Engineering",
    courseStartYear: 2024, passOutYear: 2028, degreeId: degree.id, departmentId: department.id, registeredAt: monday, activatedAt: monday, certificateName: name, certificateNameConfirmedAt: monday,
  };
  const member = await db.member.upsert({ where: { emailKey }, create: data, update: data });
  if (!(await db.studentStatus.findFirst({ where: { isDefault: true } }))) await db.studentStatus.create({ data: { name: "Active", nameKey: "active", isDefault: true } });
  const studentId = await ensureStudentForMember(member.id);

  // Skills areas: wipe the sample rows first so a re-run does not double them.
  await db.$transaction([
    db.studentProject.deleteMany({ where: { studentId } }), db.studentInternship.deleteMany({ where: { studentId } }), db.studentCertification.deleteMany({ where: { studentId } }),
    db.studentAccomplishment.deleteMany({ where: { studentId } }), db.studentTool.deleteMany({ where: { studentId } }), db.studentEducation.deleteMany({ where: { studentId } }),
    db.studentSkill.deleteMany({ where: { studentId } }),
  ]);
  const role = await db.ontRole.findFirst({ where: { isActive: true, skills: { some: {} } }, include: { skills: { orderBy: { level: "desc" } } }, orderBy: { name: "asc" } });
  if (!role) throw new Error("No ontology role with skills: run the ontology seed first.");
  const needed = role.skills.map((s) => s.skillCode);
  await db.student.update({ where: { id: studentId }, data: { gender: "MALE", dateOfBirth: new Date("2005-03-14"), city: "Chennai", state: "Tamil Nadu", linkedinUrl: "https://www.linkedin.com/in/sample-student", githubUrl: "https://github.com/sample-student", targetRoleId: role.id } });
  await db.studentProfile.upsert({
    where: { studentId },
    create: { studentId, headline: "Third-year student who builds small web tools and wants a first internship", summary: "I build small web tools in my free time and enjoy turning messy data into something people can read. I am looking for an internship where I can work with a team, learn how real projects are run and ship something people use.", hometown: "Madurai", languages: [{ name: "English", read: true, write: true, speak: true }, { name: "Tamil", read: true, write: true, speak: true }], preferredRoleIds: [role.id], preferredLocations: ["Chennai", "Bengaluru"], jobTypes: ["INTERNSHIP"], workModes: ["HYBRID", "REMOTE"], expectedCtcLpa: 4.5, availableFrom: new Date(`${today.getUTCFullYear() + 1}-01-15`), willingToRelocate: true },
    update: { headline: "Third-year student who builds small web tools and wants a first internship", summary: "I build small web tools in my free time and enjoy turning messy data into something people can read. I am looking for an internship where I can work with a team, learn how real projects are run and ship something people use.", preferredRoleIds: [role.id], preferredLocations: ["Chennai", "Bengaluru"], jobTypes: ["INTERNSHIP"], workModes: ["HYBRID", "REMOTE"], expectedCtcLpa: 4.5, availableFrom: new Date(`${today.getUTCFullYear() + 1}-01-15`), willingToRelocate: true },
  });
  await db.studentEducation.createMany({
    data: [
      { studentId, level: "CLASS_10", board: "State Board", institution: "Sample Matriculation School", startYear: 2018, endYear: 2020, gradingSystem: "PERCENTAGE", score: 92 },
      { studentId, level: "CLASS_12", board: "State Board", institution: "Sample Higher Secondary School", startYear: 2020, endYear: 2022, gradingSystem: "PERCENTAGE", score: 88 },
      { studentId, level: "UG", board: "Anna University", institution: "Sample College of Engineering", course: degree.name, specialization: department.name, startYear: 2024, endYear: 2028, ongoing: true, gradingSystem: "CGPA_10", score: 8.4 },
    ],
  });
  await db.studentTool.createMany({
    data: [["Python", "3.12", 18], ["Git", null, 20], ["SQL", null, 8], ["React", "19", 6], ["Figma", null, 4]].map(([n, v, m]) => ({ studentId, name: n as string, nameKey: (n as string).toLowerCase(), version: v as string | null, experienceMonths: m as number, lastUsedYear: today.getUTCFullYear() })),
  });
  await db.studentProject.createMany({
    data: [
      { studentId, title: "Campus events board", description: "A small web app where clubs post events and students register. I built the sign-up flow and the list pages.", url: "https://github.com/sample-student/events-board", skillCodes: needed.slice(0, 2), projectType: "PERSONAL", role: "Developer", startMonth: ym(new Date(today.getTime() - 200 * DAY)), endMonth: ym(new Date(today.getTime() - 120 * DAY)) },
      { studentId, title: "Sales dashboard", description: "A dashboard that turns a monthly sales sheet into charts for my department project.", skillCodes: needed.slice(1, 3), projectType: "ACADEMIC", role: "Team lead", startMonth: ym(new Date(today.getTime() - 100 * DAY)) },
    ],
  });
  await db.studentInternship.create({ data: { studentId, organisation: "Sample Startup Labs", role: "Web development intern", location: "Chennai", workMode: "HYBRID", startMonth: ym(new Date(today.getTime() - 90 * DAY)), endMonth: ym(new Date(today.getTime() - 60 * DAY)), description: "Fixed small bugs in the web app and wrote tests for the sign-up pages.", skillCodes: needed.slice(0, 2) } });
  await db.studentCertification.create({ data: { studentId, name: "Python for Everybody", issuer: "Coursera", issueDate: new Date(today.getTime() - 150 * DAY), noExpiry: true, credentialId: "SAMPLE-0001", url: "https://example.test/credential/sample-0001", skillCodes: needed.slice(0, 1) } });
  await db.studentAccomplishment.create({ data: { studentId, type: "HACKATHON", title: "Second place, college hackathon", issuer: "Sample College of Engineering", date: new Date(today.getTime() - 180 * DAY), description: "Built a working prototype in 24 hours with a team of four." } });
  // Ratings on the target role's skills: some met, some short, so the Career plan shows a real gap.
  await db.studentSkill.createMany({ data: needed.slice(0, 4).map((skillCode, i) => ({ studentId, skillCode, selfLevel: Math.max(0, (role.skills[i]?.level ?? 1) - (i % 2 === 0 ? 0 : 1)) })), skipDuplicates: true });

  // Events: registered last Monday, attended last Friday's session for 52 minutes, certificate issued.
  const contact = await db.osfStudents.upsert({ where: { email }, create: { email, full_name: name }, update: { full_name: name } }).catch(async () => (await db.osfStudents.findFirstOrThrow({ where: { email } })));
  let ep = await db.osfEpisodes.findFirst({ where: { event_date: { gte: new Date(`${ymd}T00:00:00Z`), lt: new Date(friday.getTime() + DAY) } } });
  if (!ep) {
    const last = await db.osfEpisodes.aggregate({ _max: { episode_number: true } });
    ep = await db.osfEpisodes.create({ data: { episode_number: (last._max.episode_number ?? 0) + 1, title: "Your first open source contribution", event_date: new Date(`${ymd}T00:00:00Z`), event_time: "7:00 PM - 8:00 PM", presenter_name: "Sample Speaker", is_active: true } });
  }
  await db.osfAttendanceParticipants.deleteMany({ where: { id: `sample-${ep.id}-${contact.id}` } });
  await db.osfEpisodeRegistrations.deleteMany({ where: { student_id: contact.id, episode_id: ep.id } });
  const reg = await db.osfEpisodeRegistrations.create({ data: { student_id: contact.id, episode_id: ep.id, registered_at: new Date(monday.getTime() + 10 * 3600_000) } });
  if (!(await db.osfAttendanceSyncs.findFirst({ where: { episode_id: ep.id } }))) await db.osfAttendanceSyncs.create({ data: { episode_id: ep.id, meeting_uuid: `sample-${ep.id}`, source: "zoom", report_complete: true } });
  await db.osfAttendanceParticipants.create({ data: { id: `sample-${ep.id}-${contact.id}`, episode_id: ep.id, registration_id: reg.id, email, name, join_time: new Date(`${ymd}T13:30:00Z`), leave_time: new Date(`${ymd}T14:22:00Z`), duration_seconds: 52 * 60, match_method: "email" } });
  if (!(await db.certificate.findUnique({ where: { memberId_episodeId_kind: { memberId: member.id, episodeId: ep.id, kind: "PARTICIPATION" } } }))) {
    await db.certificate.create({ data: { certificateId: newCertificateId(), memberId: member.id, episodeId: ep.id, episodeNumber: ep.episode_number ?? 0, recipientName: name.toUpperCase(), certificateTitle: `EP ${ep.episode_number} – ${ep.title} Participation Certificate`, sessionDate: new Date(`${ymd}T00:00:00Z`), seconds: 52 * 60 } });
  }
  console.log(`Sample data ready for ${email}: target role "${role.name}", EP ${ep.episode_number} on ${ymd} attended (52 min), registered ${monday.toISOString().slice(0, 10)}.`);
  await db.$disconnect();
}

function hash(s: string) { let h = 0; for (const c of s) h = (h * 31 + c.charCodeAt(0)) | 0; return h; }
main().catch((e) => { console.error(e instanceof Error ? e.message : e); process.exit(1); });
