// DEV ONLY: one sample chapter, one student in it, and sample events, tips and hackathons, so the whole student app can be tried locally.
// Usage: npx tsx scripts/dev-sample-world.ts [student@example.test] ["Student Name"]
// Refuses to run against a non-local DATABASE_URL (CLAUDE.md section 7). Safe to run again: it replaces the sample rows it made.
import { execFileSync } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
import { normaliseEmail } from "../src/server/identity/resolve";
import { scriptClient } from "../prisma/client-for-scripts";

const DAY = 86_400_000;
const CHAPTER = "Sample College of Engineering";

async function main() {
  if (!/@(localhost|127\.0\.0\.1)[:/]/.test(process.env.DATABASE_URL ?? "")) throw new Error("dev-sample-world refuses to run against a non-local DATABASE_URL");
  const email = process.argv[2] ?? "sample.student@example.test";
  const name = process.argv[3] ?? "Meena Ramesh";
  const db = scriptClient();

  // 1. The chapter (college), valid for the current term.
  let chapter = await db.chapter.findFirst({ where: { kind: "COLLEGE", name: CHAPTER, deletedAt: null } });
  if (!chapter) chapter = await db.chapter.create({ data: { name: CHAPTER, seats: 500, startsOn: new Date(Date.now() - 180 * DAY), endsOn: new Date(Date.now() + 180 * DAY), adminName: "Sample Chapter Admin", adminEmail: "chapter.admin@example.test" } });

  // 2. The member, placed in that chapter first, so the student record is made in it.
  const degree = (await db.degree.findFirst({ orderBy: { name: "asc" } })) ?? (await db.degree.create({ data: { name: "B.E.", nameKey: "b.e.", level: "UG" } }));
  const department = (await db.department.findFirst({ orderBy: { name: "asc" } })) ?? (await db.department.create({ data: { name: "Computer Science", nameKey: "computer science" } }));
  const emailKey = normaliseEmail(email);
  const data = { name, email, emailKey, status: "ACTIVE" as const, chapterId: chapter.id, mobile: "+919000088001", yearOfStudy: "3rd year", college: CHAPTER, courseStartYear: 2024, passOutYear: 2028, degreeId: degree.id, departmentId: department.id, registeredAt: new Date(), activatedAt: new Date() };
  const member = await db.member.upsert({ where: { emailKey }, create: data, update: data });

  // 3. Skills areas and last Friday's attended session with its certificate (existing script).
  execFileSync("npx", ["tsx", "--conditions=react-server", "scripts/dev-sample-student.ts", email, name], { stdio: "inherit", env: process.env });

  // 4. Events: a session next Friday the student is registered for, and a tip on the attended one.
  const contact = await db.osfStudents.findFirstOrThrow({ where: { email } });
  const now = new Date();
  const today = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const ahead = ((5 - today.getUTCDay() + 7) % 7) || 7;
  const nextFriday = new Date(today.getTime() + ahead * DAY);
  let next = await db.osfEpisodes.findFirst({ where: { event_date: nextFriday, title: "Sample upcoming session" } });
  if (!next) {
    const last = await db.osfEpisodes.aggregate({ _max: { episode_number: true } });
    next = await db.osfEpisodes.create({ data: { episode_number: (last._max.episode_number ?? 0) + 1, title: "Sample upcoming session", event_date: nextFriday, event_time: "7:00 PM - 8:00 PM", event_mode: "Online", presenter_name: "Sample Speaker", presenter_designation: "Software Engineer", is_active: true } });
  }
  if (!(await db.osfEpisodeRegistrations.findFirst({ where: { student_id: contact.id, episode_id: next.id } }))) await db.osfEpisodeRegistrations.create({ data: { student_id: contact.id, episode_id: next.id } });
  const attended = await db.osfEpisodeRegistrations.findFirst({ where: { student_id: contact.id, episode_id: { not: next.id } }, orderBy: { registered_at: "desc" } });
  if (attended && !(await db.osfTips.findFirst({ where: { episode_id: attended.episode_id, text: { startsWith: "Sample tip" } } }))) {
    await db.osfTips.create({ data: { text: "Sample tip: read the tests before you read the code.", episode_id: attended.episode_id, is_tip_of_week: true, published_at: new Date() } });
  }

  // 5. Hackathons: interests, a Zing profile, three approved fake hackathons and one save.
  const names: [string, string][] = [["THEME", "Education"], ["TECH", "AI and ML"], ["THEME", "Open source"], ["LEVEL", "Beginner-friendly"]];
  const ids: string[] = [];
  for (const [group, n] of names) ids.push((await db.interest.upsert({ where: { group_nameKey: { group, nameKey: n.toLowerCase() } }, create: { group, name: n, nameKey: n.toLowerCase() }, update: {} })).id);
  await db.memberInterest.deleteMany({ where: { memberId: member.id } });
  await db.memberInterest.createMany({ data: ids.map((interestId) => ({ memberId: member.id, interestId })) });
  await db.memberZing.upsert({ where: { memberId: member.id }, create: { memberId: member.id, city: "Chennai", travel: "NEAR" }, update: { city: "Chennai", travel: "NEAR" } });
  await db.hackathonEvent.deleteMany({ where: { officialUrl: { startsWith: "https://example.test/sample-world-" } } });
  const base = { organizer: "Sample Organizer", state: "APPROVED", source: "MANUAL", startsOn: new Date(Date.now() + 60 * DAY), endsOn: new Date(Date.now() + 62 * DAY), prizeKind: "NOT_ANNOUNCED" };
  const rows = [["Sample Hackathon One", "ONLINE", "OPEN", "A beginner education hackathon with AI and ML tracks"], ["Sample Hackathon Two", "IN_PERSON", "UPCOMING", "An open source build day"], ["Sample Hackathon Three", "HYBRID", "OPEN", "Education and open source"]] as const;
  for (const [i, [title, format, regStatus, description]] of rows.entries()) {
    const e = await db.hackathonEvent.create({ data: { ...base, title, format, regStatus, description, city: "Chennai", officialUrl: `https://example.test/sample-world-${i}` } });
    if (i === 0) await db.hackathonSave.upsert({ where: { memberId_hackathonId: { memberId: member.id, hackathonId: e.id } }, create: { memberId: member.id, hackathonId: e.id }, update: {} });
  }

  // 6. A one-day sign-in cookie for the student (the app stores only its hash).
  const token = randomBytes(32).toString("base64url");
  await db.memberSession.create({ data: { memberId: member.id, id: createHash("sha256").update(token).digest("hex"), createdAt: now, lastSeenAt: now, expiresAt: new Date(now.getTime() + DAY) } });
  console.log(`\nSample chapter "${CHAPTER}", student ${name} <${email}>, session next Friday (${nextFriday.toISOString().slice(0, 10)}), 3 hackathons ready.`);
  console.log("Sign in as the student: open http://localhost:3000/home, then in the browser console run:");
  console.log(`  document.cookie = "dos_member_session=${token}; path=/"; location.href = "/home"`);
  await db.$disconnect();
}
main().catch((e) => { console.error(e instanceof Error ? e.message : e); process.exit(1); });
