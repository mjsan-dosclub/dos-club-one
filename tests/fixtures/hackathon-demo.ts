// Fake people and hackathons so the Connect flow (accept, decline, block, report) can be seen on a local database.
// Only @example.test, +9190000xxxxx and example.test links (CLAUDE.md §2). Never run against a real database: prisma/seed.dev.ts refuses non-local URLs.
import type { PrismaClient } from "../../src/generated/prisma/client";

const DAY = 86_400_000;
export const DEMO_EMAIL_PREFIX = "demo-team-";
export const DEMO_VIEWER_EMAIL = "ravi@example.test";
export const DEMO_EVENT_PREFIX = "https://hackathon-demo.example.test/";

const PEOPLE: { name: string; roles: string; skills: string; tech: string; college: string }[] = [
  { name: "Anjali Menon", roles: "Frontend", skills: "React, CSS", tech: "Next.js", college: "Demo University" },
  { name: "Karthik Raj", roles: "Frontend, UI/UX", skills: "Figma, React", tech: "Tailwind", college: "Sample College of Engineering" },
  { name: "Fathima Khan", roles: "UI/UX", skills: "Figma, research", tech: "Figma", college: "Example Institute of Technology" },
  { name: "Suresh Pillai", roles: "Presenter", skills: "Public speaking, slides", tech: "Canva", college: "Test Arts & Science College" },
  { name: "Divya Iyer", roles: "Frontend", skills: "HTML, JavaScript", tech: "Vue", college: "Demo University" },
  { name: "Joseph Thomas", roles: "UI/UX, Presenter", skills: "Design, storytelling", tech: "Figma", college: "Sample College of Engineering" },
  { name: "Lakshmi Das", roles: "Backend", skills: "Python, SQL", tech: "Django", college: "Example Institute of Technology" },
  { name: "Mohammed Reddy", roles: "Frontend", skills: "React", tech: "React Native", college: "Test Arts & Science College" },
  { name: "Priya Nair", roles: "Presenter", skills: "Pitching", tech: "Slides", college: "Demo University" },
  { name: "Vignesh Sharma", roles: "Backend", skills: "Java, SQL", tech: "Spring", college: "Sample College of Engineering" },
  { name: "Sneha Kumar", roles: "Frontend, Presenter", skills: "React, pitching", tech: "Next.js", college: "Example Institute of Technology" },
  { name: "Rahul Iyer", roles: "UI/UX", skills: "Wireframes", tech: "Figma", college: "Test Arts & Science College" },
  { name: "Arun Raj", roles: "Frontend", skills: "CSS animation", tech: "Svelte", college: "Demo University" },
  { name: "Meena Das", roles: "UI/UX, Frontend", skills: "Design systems", tech: "Figma, React", college: "Sample College of Engineering" },
  { name: "Ganesh Pillai", roles: "Presenter, Frontend", skills: "Demos", tech: "Slides", college: "Example Institute of Technology" },
];

const day = (offset: number) => new Date(Math.floor(Date.now() / DAY) * DAY + offset * DAY);

/**
 * Adds (or resets) the demo: the viewer (Ravi Kumar, who needs frontend, UI/UX and a presenter), 15 sample members with Connect cards, 3 hackathons,
 * requests in every state and 3 member reports. Safe to run again: it replaces its own rows and touches nothing else.
 */
export async function seedHackathonDemo(db: PrismaClient) {
  const emailKeys = [DEMO_VIEWER_EMAIL, ...PEOPLE.map((_, i) => `${DEMO_EMAIL_PREFIX}${i + 1}@example.test`)];
  const existing = await db.member.findMany({ where: { emailKey: { in: emailKeys } }, select: { id: true } });
  const ids = existing.map((m) => m.id);
  if (ids.length) {
    await db.memberReport.deleteMany({ where: { OR: [{ reporterId: { in: ids } }, { reportedId: { in: ids } }] } });
    await db.teamRequest.deleteMany({ where: { OR: [{ fromId: { in: ids } }, { toId: { in: ids } }] } });
    await db.memberBlock.deleteMany({ where: { OR: [{ blockerId: { in: ids } }, { blockedId: { in: ids } }] } });
    await db.hackathonSave.deleteMany({ where: { memberId: { in: ids } } });
  }
  await db.hackathonEvent.deleteMany({ where: { officialUrl: { startsWith: DEMO_EVENT_PREFIX } } });

  const degree = await db.degree.upsert({ where: { nameKey: "be-hackathon-demo" }, update: {}, create: { name: "B.E. Demo", nameKey: "be-hackathon-demo", level: "UG" } });
  const dept = await db.department.upsert({ where: { nameKey: "cse-hackathon-demo" }, update: {}, create: { name: "CSE Demo", nameKey: "cse-hackathon-demo" } });
  const member = async (name: string, email: string, mobile: string, college: string) => {
    const data = { degreeId: degree.id, departmentId: dept.id, name, email, emailKey: email, status: "ACTIVE" as const, activatedAt: new Date(), registeredAt: new Date(), consentedAt: new Date(), mobile, college, yearOfStudy: "3rd year", courseStartYear: 2024, passOutYear: 2028 };
    return db.member.upsert({ where: { emailKey: email }, create: data, update: { name, status: "ACTIVE", mobile, college, degreeId: degree.id, departmentId: dept.id } });
  };
  const card = (memberId: string, o: { roles: string; learn?: string; skills: string; tech: string; slug: string }) => {
    const data = { skills: o.skills, tech: o.tech, rolesHave: o.roles, rolesLearn: o.learn ?? null, contribution: "Happy to build and ship in the time we have.", city: "Chennai", travel: "NEAR", linkedin: `https://linkedin.example.test/in/${o.slug}`, github: `https://github.example.test/${o.slug}`, discord: `${o.slug}#0001`, useAnswers: true, showCard: true, removedAt: null };
    return db.memberZing.upsert({ where: { memberId }, create: { memberId, ...data }, update: data });
  };

  const viewer = await member("Ravi Kumar", DEMO_VIEWER_EMAIL, "9000012345", "Sample College of Engineering");
  await card(viewer.id, { roles: "Backend", learn: "UI/UX, Presenter", skills: "Python, SQL", tech: "FastAPI", slug: "ravi-demo" });
  const people = [];
  for (const [i, p] of PEOPLE.entries()) {
    const m = await member(p.name, `${DEMO_EMAIL_PREFIX}${i + 1}@example.test`, `90000130${String(i + 1).padStart(2, "0")}`, p.college);
    await card(m.id, { roles: p.roles, skills: p.skills, tech: p.tech, slug: `demo-${i + 1}` });
    people.push(m);
  }

  const event = (slug: string, title: string, over: Record<string, unknown>) =>
    db.hackathonEvent.create({ data: { title, organizer: "Sample Organizer", officialUrl: `${DEMO_EVENT_PREFIX}${slug}`, format: "ONLINE", state: "APPROVED", prizeKind: "AMOUNT", currency: "INR", prizeValue: 50000, description: "A sample hackathon for trying the team match and Connect.", country: "India", city: "Chennai", ...over } as never });
  const open = await event("open", "Sample Build Sprint", { regStatus: "OPEN", startsOn: day(30), endsOn: day(32), regDeadline: day(14) });
  const upcoming = await event("upcoming", "Sample Campus Hack", { regStatus: "UPCOMING", format: "IN_PERSON", startsOn: day(75), endsOn: day(76), regDeadline: day(60) });
  const ended = await event("ended", "Sample Winter Jam", { regStatus: "ENDED", startsOn: day(-40), endsOn: day(-38), regDeadline: day(-50), prizeKind: "NOT_ANNOUNCED", prizeValue: null });
  await db.hackathonSave.createMany({ data: [{ memberId: viewer.id, hackathonId: open.id }, { memberId: viewer.id, hackathonId: upcoming.id }] });

  const req = (from: string, to: string, state: string, over: Record<string, unknown> = {}) =>
    db.teamRequest.create({ data: { fromId: from, toId: to, hackathonId: open.id, state, role: "Frontend", brings: "React, CSS", why: "Matches 2 of 3 skills your team needs", decidedAt: state === "PENDING" ? null : new Date(), ...over } });
  const [p1, p2, p3, p4, p5, p6, p7, p8, p9, p10, p11, p12] = people;
  // To answer: accept one, decline one, decline and block one, report and block one.
  await req(p1!.id, viewer.id, "PENDING");
  await req(p2!.id, viewer.id, "PENDING", { role: "Frontend, UI/UX", brings: "Figma, React" });
  await req(p3!.id, viewer.id, "PENDING", { role: "UI/UX", brings: "Figma, research" });
  await req(p4!.id, viewer.id, "PENDING", { role: "Presenter", brings: "Public speaking, slides" });
  // Sent by the viewer: waiting, accepted (shows their links), declined, cancelled.
  await req(viewer.id, p5!.id, "PENDING", { role: "Backend", brings: "Python, SQL" });
  await req(viewer.id, p6!.id, "ACCEPTED", { role: "Backend", brings: "Python, SQL" });
  await req(viewer.id, p7!.id, "DECLINED", { role: "Backend", brings: "Python, SQL" });
  await req(viewer.id, p8!.id, "CANCELLED", { role: "Backend", brings: "Python, SQL" });
  // Reports for the club team to review: new, in review, and one decided with a warning.
  const r1 = await req(p9!.id, p10!.id, "CANCELLED", { hackathonId: ended.id });
  const r2 = await req(p11!.id, p12!.id, "CANCELLED", { hackathonId: ended.id });
  const r3 = await req(p10!.id, p11!.id, "CANCELLED", { hackathonId: ended.id });
  await db.memberReport.create({ data: { reporterId: p9!.id, reportedId: p10!.id, requestId: r1.id, reason: "SPAM", state: "NEW" } });
  await db.memberReport.create({ data: { reporterId: p11!.id, reportedId: p12!.id, requestId: r2.id, reason: "HARASSMENT", state: "IN_REVIEW" } });
  await db.memberReport.create({ data: { reporterId: p10!.id, reportedId: p11!.id, requestId: r3.id, reason: "PHONE_OR_PHOTO", state: "RESOLVED", decision: "WARN", note: "Checked the messages. Warned about sharing a phone number.", decidedAt: new Date() } });
  return { viewerId: viewer.id, eventIds: { open: open.id, upcoming: upcoming.id, ended: ended.id }, peopleIds: people.map((p) => p.id) };
}
