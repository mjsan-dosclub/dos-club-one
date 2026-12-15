// LOCAL TEST ONLY (DC-353, DC-355): a full fake club to test the whole app with volume.
// 80 fake students in 5 chapters, skills ratings and target roles from the real ontology, projects, certificates, Friday attendance,
// Connect cards, hackathon interests and requests, plus the real India hackathons in prisma/local-test/hackathons-india.json.
// Usage: npx tsx --conditions=react-server scripts/local-test-world.ts [--students=80]
// Uses its own database `dos_launch` on the local Postgres (127.0.0.1:54329). Refuses to run against anything else. Safe to run again: it rebuilds its own rows.
import { execSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import pg from "pg";

const LOCAL_URL = "postgresql://dos:dos-local-only@127.0.0.1:54329/dos_launch";
const ADMIN_URL = "postgresql://dos:dos-local-only@127.0.0.1:54329/postgres";
const DAY = 86_400_000;
const arg = (n: string, d: number) => Number(process.argv.find((a) => a.startsWith(`--${n}=`))?.split("=")[1] ?? d);

// Small seeded random so every run builds the same club.
function rng(seed: number) {
  let t = seed >>> 0;
  return () => {
    t = (t + 0x6d2b79f5) >>> 0;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

const FIRST = ["Arun", "Priya", "Karthik", "Divya", "Vignesh", "Meena", "Rahul", "Sneha", "Lakshmi", "Suresh", "Anjali", "Mohammed", "Fathima", "Joseph", "Ganesh", "Harini", "Naveen", "Pooja", "Sanjay", "Deepa", "Kiran", "Nisha", "Varun", "Ayesha", "Manoj", "Keerthi", "Ashwin", "Revathi", "Tarun", "Swathi"];
const LAST = ["Kumar", "Raj", "Sharma", "Iyer", "Nair", "Reddy", "Das", "Khan", "Thomas", "Pillai", "Menon", "Patel", "Singh", "Gupta", "Bose", "Rao", "Shetty", "Joshi"];
const CHAPTERS = ["Example Institute of Technology", "Sample College of Engineering", "Demo University", "Test Arts & Science College", "Local Test Polytechnic"];
const CITIES = ["Chennai", "Coimbatore", "Bengaluru", "Hyderabad", "Pune", "Kochi", "Madurai", "Delhi"];
const ROLES_HAVE = ["Frontend", "Backend", "UI/UX", "Presenter", "Data and ML", "Mobile", "DevOps", "Hardware"];
const SKILL_WORDS = ["React", "Python", "SQL", "Figma", "Java", "Node.js", "TensorFlow", "Flutter", "Docker", "C++", "Public speaking", "Pitching"];
const TECH = ["Next.js", "Django", "Spring", "Figma", "FastAPI", "Flutter", "Arduino", "Vue", "Svelte", "Tailwind"];
// Interest names are matched as words inside a hackathon's title and description (src/server/zing.ts), so these are words the real hackathons use.
const INTERESTS: [string, string][] = [["THEME", "Health"], ["THEME", "Sustainability"], ["THEME", "Social"], ["THEME", "Blockchain"], ["TECH", "AI"], ["TECH", "Web3"], ["TECH", "Web"], ["TECH", "Data"], ["TECH", "Cyber"], ["TECH", "Quantum"], ["FORMAT", "Online"], ["FORMAT", "In person"], ["LEVEL", "Beginner-friendly"]];

type HackJson = { title: string; organizer: string; officialUrl: string; description: string | null; format: string; regStatus: string; city: string | null; country: string | null; startsOn: string; endsOn: string; regDeadline: string | null; prizeKind: string; currency: string | null; prizeValue: number | null; goodies: boolean };

async function main() {
  const students = arg("students", 80);
  // 1. The database: its own `dos_launch`, migrated and given the base data (statuses, degrees, ontology).
  const admin = new pg.Client({ connectionString: ADMIN_URL });
  await admin.connect();
  if (!(await admin.query("SELECT 1 FROM pg_database WHERE datname = 'dos_launch'")).rowCount) await admin.query("CREATE DATABASE dos_launch");
  await admin.end();
  process.env.DATABASE_URL = LOCAL_URL;
  if (!/@(127\.0\.0\.1|localhost)[:/]/.test(process.env.DATABASE_URL)) throw new Error("local-test-world refuses to run against a non-local DATABASE_URL");
  const env = { ...process.env, DATABASE_URL: LOCAL_URL };
  execSync("npx prisma migrate deploy", { env, stdio: "pipe" });
  execSync("npx tsx prisma/seed.ts", { env, stdio: "pipe" });

  const { scriptClient } = await import("../prisma/client-for-scripts");
  const { normaliseEmail } = await import("../src/server/identity/resolve");
  const { ensureStudentForMember } = await import("../src/server/member-student");
  const { newCertificateId } = await import("../src/lib/certificate");
  const { hashPassword } = await import("../src/server/auth/password");
  const { randomBytes } = await import("node:crypto");
  const db = scriptClient(LOCAL_URL);
  const r = rng(20261215);
  const pick = <T,>(a: readonly T[]): T => a[Math.floor(r() * a.length)]!;
  const some = <T,>(a: readonly T[], n: number): T[] => [...a].sort(() => r() - 0.5).slice(0, n);

  // 2. Clean our own rows (the people use @example.test only).
  const old = await db.member.findMany({ where: { emailKey: { startsWith: "lt-student-" } }, select: { id: true, studentId: true } });
  const oldIds = old.map((m) => m.id);
  if (oldIds.length) {
    await db.memberReport.deleteMany({ where: { OR: [{ reporterId: { in: oldIds } }, { reportedId: { in: oldIds } }] } });
    await db.teamRequest.deleteMany({ where: { OR: [{ fromId: { in: oldIds } }, { toId: { in: oldIds } }] } });
    await db.certificate.deleteMany({ where: { memberId: { in: oldIds } } });
    await db.memberSession.deleteMany({ where: { memberId: { in: oldIds } } });
    await db.member.updateMany({ where: { id: { in: oldIds } }, data: { studentId: null } });
    await db.student.deleteMany({ where: { id: { in: old.map((m) => m.studentId).filter((x): x is string => !!x) } } });
    await db.member.deleteMany({ where: { id: { in: oldIds } } });
  }
  await db.hackathonEvent.deleteMany({ where: { source: "LOCAL_TEST" } });
  await db.osfAttendanceParticipants.deleteMany({ where: { id: { startsWith: "lt-" } } });

  // 2b. A local Super Admin. Its password is made fresh on every run and printed here only; two-step is set up at first sign-in with ONE_LOCAL_2FA_CODE.
  const adminPassword = randomBytes(9).toString("base64url");
  const adminData = { name: "Local Test Super Admin", role: "SUPER_ADMIN" as const, passwordHash: await hashPassword(adminPassword), totpEnabled: false, totpSecretEnc: null, failedAttempts: 0, lockedUntil: null, isActive: true, mustChangePassword: false };
  await db.adminUser.upsert({ where: { email: "lt-super-admin@example.test" }, create: { email: "lt-super-admin@example.test", ...adminData }, update: adminData });

  // 3. Chapters.
  const chapters = [];
  for (const [i, name] of CHAPTERS.entries()) {
    const existing = await db.chapter.findFirst({ where: { kind: "COLLEGE", name, deletedAt: null } });
    chapters.push(existing ?? (await db.chapter.create({ data: { name, seats: 40 + i * 10, startsOn: new Date(Date.now() - 120 * DAY), endsOn: new Date(Date.now() + 245 * DAY), adminName: `Admin ${i + 1}`, adminEmail: `lt-admin-${i + 1}@example.test`, paymentRef: `LT-PAY-${i + 1}` } })));
  }
  const degreeAll = await db.degree.findMany();
  const deptAll = await db.department.findMany();
  if (!degreeAll.length || !deptAll.length) throw new Error("No degrees or departments: the base seed did not run.");

  // 4. Interests master.
  const interestRows = [];
  for (const [group, name] of INTERESTS) interestRows.push(await db.interest.upsert({ where: { group_nameKey: { group, nameKey: name.toLowerCase() } }, create: { group, name, nameKey: name.toLowerCase() }, update: {} }));

  // 5. Ontology: roles that have skills.
  const roles = await db.ontRole.findMany({ where: { isActive: true, skills: { some: {} } }, include: { skills: true }, take: 400 });
  if (roles.length < 10) throw new Error("Ontology roles missing: the base seed did not run.");
  const skillCodes = (await db.ontSkill.findMany({ select: { code: true }, take: 400 })).map((s) => s.code);

  // 6. Past Fridays (Events and certificates): 10 sessions, the last one a week ago.
  const today = new Date(Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth(), new Date().getUTCDate()));
  const lastFri = new Date(today.getTime() - (((today.getUTCDay() - 5 + 7) % 7) || 7) * DAY);
  const lastNo = (await db.osfEpisodes.aggregate({ _max: { episode_number: true } }))._max.episode_number ?? 0;
  const episodes = [];
  for (let k = 9; k >= 0; k--) {
    const date = new Date(lastFri.getTime() - k * 7 * DAY);
    const found = await db.osfEpisodes.findFirst({ where: { event_date: date, title: { startsWith: "Local test session" } } });
    const ep = found ?? (await db.osfEpisodes.create({ data: { episode_number: lastNo + 10 - k, title: `Local test session ${10 - k}`, event_date: date, event_time: "7:00 PM - 8:00 PM", presenter_name: "Local Test Speaker", is_active: true } }));
    if (!(await db.osfAttendanceSyncs.findFirst({ where: { episode_id: ep.id } }))) await db.osfAttendanceSyncs.create({ data: { episode_id: ep.id, meeting_uuid: `lt-${ep.id}`, source: "zoom", report_complete: true } });
    episodes.push({ ep, date });
  }

  // A session next Friday, so Home shows a next session and students can register for it.
  const nextFri = new Date(lastFri.getTime() + 14 * DAY);
  const upcoming = (await db.osfEpisodes.findFirst({ where: { event_date: nextFri, title: "Local test upcoming session" } })) ?? (await db.osfEpisodes.create({ data: { episode_number: lastNo + 11, title: "Local test upcoming session", event_date: nextFri, event_time: "7:00 PM - 8:00 PM", presenter_name: "Local Test Speaker", is_active: true } }));
  void upcoming;

  // 7. The students.
  const members = [];
  const sessionAt = new Date();
  for (let i = 1; i <= students; i++) {
    const nn = String(i).padStart(2, "0");
    const name = `${pick(FIRST)} ${pick(LAST)}`;
    const email = `lt-student-${nn}@example.test`;
    const chapter = chapters[(i - 1) % chapters.length]!;
    const start = pick([2023, 2024, 2025]);
    const degree = pick(degreeAll);
    const dept = pick(deptAll);
    const joined = new Date(Date.now() - (20 + Math.floor(r() * 90)) * DAY);
    const member = await db.member.create({ data: { name, email, emailKey: normaliseEmail(email), status: "ACTIVE", chapterId: chapter.id, college: chapter.name, mobile: `90000140${nn}`, yearOfStudy: `${Math.min(4, 2027 - start)}th year`, courseStartYear: start, passOutYear: start + 4, degreeId: degree.id, departmentId: dept.id, registeredAt: joined, activatedAt: joined, consentedAt: joined, certificateName: name, certificateNameConfirmedAt: joined } });
    const studentId = await ensureStudentForMember(member.id);
    // Skills: a target role, most of its skills rated close to the level it asks for.
    const role = pick(roles);
    const level = (n: number) => Math.max(0, Math.min(6, n));
    const rated = some(role.skills, Math.max(3, Math.floor(role.skills.length * (0.4 + r() * 0.6))));
    await db.studentSkill.deleteMany({ where: { studentId } });
    await db.studentSkill.createMany({ data: rated.map((s) => ({ studentId, skillCode: s.skillCode, selfLevel: level(s.level - Math.floor(r() * 3)) })), skipDuplicates: true });
    const extra = some(skillCodes, 3 + Math.floor(r() * 4)).filter((c) => !rated.some((s) => s.skillCode === c));
    await db.studentSkill.createMany({ data: extra.map((skillCode) => ({ studentId, skillCode, selfLevel: 1 + Math.floor(r() * 3) })), skipDuplicates: true });
    await db.studentProfile.upsert({ where: { studentId }, create: { studentId, headline: `${degree.name} student interested in ${role.name}`, summary: "Local test profile. I build small projects and want a first internship.", preferredRoleIds: [role.id], preferredLocations: [pick(CITIES)], jobTypes: ["INTERNSHIP", "FULL_TIME"], workModes: ["HYBRID"] }, update: { preferredRoleIds: [role.id] } });
    await db.student.update({ where: { id: studentId }, data: { city: pick(CITIES), state: "Tamil Nadu" } });
    if (r() < 0.6) await db.studentProject.create({ data: { studentId, title: `${pick(TECH)} project ${nn}`, description: "A small project built for a college course and shared with classmates.", skillCodes: rated.slice(0, 2).map((s) => s.skillCode), projectType: pick(["PERSONAL", "ACADEMIC"]), role: "Developer", startMonth: "2026-06" } });
    if (r() < 0.3) await db.studentCertification.create({ data: { studentId, name: "Python for Everybody", issuer: "Coursera", issueDate: new Date(Date.now() - 150 * DAY), noExpiry: true, credentialId: `LT-${nn}`, skillCodes: rated.slice(0, 1).map((s) => s.skillCode) } });
    if (r() < 0.25) await db.studentAccomplishment.create({ data: { studentId, type: "HACKATHON", title: "College hackathon finalist", issuer: chapter.name, date: new Date(Date.now() - 200 * DAY), description: "Built a working prototype with a team in one day." } });
    // Connect card and interests (most students, so matching has people to find).
    if (i <= 6 || r() < 0.85) { // students 01 to 06 are the 6-browser test accounts: always ready to match
      const have = some(ROLES_HAVE, 1 + Math.floor(r() * 2));
      await db.memberZing.upsert({ where: { memberId: member.id }, create: { memberId: member.id, skills: some(SKILL_WORDS, 3).join(", "), tech: pick(TECH), rolesHave: have.join(", "), rolesLearn: pick(ROLES_HAVE), contribution: "Happy to build and ship in the time we have.", city: pick(CITIES), travel: pick(["REMOTE", "NEAR", "ANYWHERE"]), linkedin: `https://linkedin.example.test/in/lt-${nn}`, github: `https://github.example.test/lt-${nn}`, discord: `lt-${nn}`, useAnswers: true, showCard: true }, update: {} });
      await db.memberInterest.createMany({ data: some(interestRows, 3 + Math.floor(r() * 3)).map((x) => ({ memberId: member.id, interestId: x.id })), skipDuplicates: true });
    }
    // Events: a contact row, registrations for the past sessions and attendance for most.
    const contact = await db.osfStudents.upsert({ where: { email }, create: { email, full_name: name }, update: { full_name: name } }).catch(async () => db.osfStudents.findFirstOrThrow({ where: { email } }));
    const rate = 0.3 + r() * 0.7;
    for (const { ep, date } of episodes) {
      if (date.getTime() < joined.getTime() - 7 * DAY || r() > rate) continue;
      const reg = await db.osfEpisodeRegistrations.create({ data: { student_id: contact.id, episode_id: ep.id, registered_at: new Date(date.getTime() - 3 * DAY) } });
      const minutes = 20 + Math.floor(r() * 45);
      const ymd = date.toISOString().slice(0, 10);
      await db.osfAttendanceParticipants.create({ data: { id: `lt-${ep.id}-${contact.id}`, episode_id: ep.id, registration_id: reg.id, email, name, join_time: new Date(`${ymd}T13:30:00Z`), leave_time: new Date(date.getTime() + 13.5 * 3600_000 + minutes * 60_000), duration_seconds: minutes * 60, match_method: "email" } });
      if (minutes >= 40) await db.certificate.create({ data: { certificateId: newCertificateId(), memberId: member.id, episodeId: ep.id, episodeNumber: ep.episode_number ?? 0, recipientName: name.toUpperCase(), certificateTitle: `EP ${ep.episode_number} – ${ep.title} Participation Certificate`, sessionDate: date, seconds: minutes * 60 } });
    }
    members.push(member);
  }

  // 8. Real India hackathons from the research file (each with its source link).
  const file = "prisma/local-test/hackathons-india.json";
  let loaded = 0;
  const events = [];
  if (existsSync(file)) {
    const rows = JSON.parse(readFileSync(file, "utf8")) as HackJson[];
    for (const h of rows) {
      events.push(await db.hackathonEvent.create({ data: { title: h.title, organizer: h.organizer, officialUrl: h.officialUrl, description: h.description, format: h.format, regStatus: h.regStatus, city: h.city, country: h.country ?? "India", startsOn: new Date(h.startsOn), endsOn: new Date(h.endsOn), regDeadline: h.regDeadline ? new Date(h.regDeadline) : null, prizeKind: h.prizeKind, currency: h.currency, prizeValue: h.prizeValue, goodies: h.goodies, source: "LOCAL_TEST", state: "APPROVED" } }));
      loaded++;
    }
  } else console.log(`(no ${file} yet: hackathons skipped; run again when it exists)`);

  // 9. Saves and team requests so Connect has live traffic.
  const open = events.filter((e) => e.regStatus === "OPEN" || e.regStatus === "UPCOMING");
  if (open.length) {
    for (const m of members) await db.hackathonSave.createMany({ data: some(open, 1 + Math.floor(r() * 3)).map((e) => ({ memberId: m.id, hackathonId: e.id })), skipDuplicates: true });
    const STATES = ["PENDING", "PENDING", "ACCEPTED", "DECLINED"];
    for (let k = 0; k < Math.min(60, members.length); k++) {
      const a = pick(members), b = pick(members);
      if (a.id === b.id) continue;
      const state = pick(STATES);
      await db.teamRequest.create({ data: { fromId: a.id, toId: b.id, hackathonId: pick(open).id, state, role: pick(ROLES_HAVE), brings: some(SKILL_WORDS, 2).join(", "), why: "Matches the skills your team needs", decidedAt: state === "PENDING" ? null : new Date() } }).catch(() => undefined);
    }
  }

  console.log(`\nLocal test world ready in dos_launch: ${members.length} students, ${chapters.length} chapters, ${episodes.length} Friday sessions, ${loaded} hackathons.`);
  console.log("Start the app against it:  DATABASE_URL=" + LOCAL_URL + " ONE_LOCAL_TEST=1 ONE_LOCAL_2FA_CODE=123456 npm run dev");
  console.log("Sign in as a student:      http://localhost:3000/api/dev-login?email=lt-student-01@example.test   (01 to " + String(members.length).padStart(2, "0") + ")");
  console.log(`Super Admin:               http://localhost:3400/ops/sign-in   user lt-super-admin@example.test   password ${adminPassword}   two-step code 123456 (this run only)`);
  void sessionAt;
  await db.$disconnect();
}
main().catch((e) => { console.error(e instanceof Error ? e.message : e); process.exit(1); });
