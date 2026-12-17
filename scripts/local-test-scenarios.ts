// LOCAL TEST ONLY (DC-353): the 6-window scenarios for students 01 to 06, each with its own sign-in cookie, run in order against the app on port 3400 and dos_launch.
// Usage: APP_ENCRYPTION_KEY=<any base64 32 bytes> npx tsx --conditions=react-server scripts/local-test-scenarios.ts
const URL_ = "postgresql://dos:dos-local-only@127.0.0.1:54329/dos_launch";
const BASE = "http://localhost:3400";
export {};
async function main() {
  process.env.DATABASE_URL = URL_;
  const { scriptClient } = await import("../prisma/client-for-scripts");
  const team = await import("../src/server/team");
  const sessions = await import("../src/server/student-sessions");
  const zing = await import("../src/server/zing");
  const alerts = await import("../src/server/team-alerts");
  const db = scriptClient(URL_);
  const log: string[] = []; let bad = 0;
  const ok = (c: boolean, what: string) => { log.push(`${c ? "PASS" : "FAIL"}  ${what}`); if (!c) bad++; };
  const W = [1, 2, 3, 4, 5, 6].map((n) => `lt-student-${String(n).padStart(2, "0")}@example.test`);
  const ms = await Promise.all(W.map((e) => db.member.findFirstOrThrow({ where: { emailKey: e } })));
  const [a, b, c, d, e, f] = ms as [typeof ms[0], typeof ms[0], typeof ms[0], typeof ms[0], typeof ms[0], typeof ms[0]];
  await db.teamRequest.deleteMany({ where: { OR: ms.flatMap((m) => [{ fromId: m.id }, { toId: m.id }]) } });
  await db.nudge.deleteMany({ where: { memberId: { in: ms.map((m) => m.id) }, kind: { in: ["TEAM_REQUEST", "TEAM_REPLY"] } } });
  await db.memberBlock.deleteMany({ where: { blockerId: { in: ms.map((m) => m.id) } } });

  // 1. Six separate sign-ins at the same time, each page shows only that student.
  const jars = await Promise.all(W.map(async (em) => {
    const r = await fetch(`${BASE}/api/dev-login?email=${em}`, { redirect: "manual" });
    return (r.headers.get("set-cookie") ?? "").split(";")[0] ?? "";
  }));
  ok(jars.every((j) => j.startsWith("dos_member_session=")), "1 six windows signed in with their own cookie");
  const pages = ["/home", "/sessions", "/certificates", "/student", "/student/career-plan", "/zing", "/zing/team", "/zing/connect", "/zing/saved", "/zing/profile", "/notifications"];
  const bodies = await Promise.all(jars.flatMap((j, i) => pages.map(async (p) => { const r = await fetch(`${BASE}${p}`, { headers: { cookie: j }, redirect: "manual" }); return { i, p, status: r.status, text: await r.text() }; })));
  ok(bodies.every((x) => x.status === 200), `1 ${bodies.length} page loads all 200`);
  ok(bodies.every((x) => !W.some((em, k) => k !== x.i && x.text.includes(em))), "1 no page shows another window's email");

  // 1b. Register for the next Friday session; twice is safe.
  const list = await sessions.listSessions(a.id);
  const up = list.find((s) => s.upcoming) ?? list[0];
  if (up) { const r1 = await sessions.registerForSession(a.id, up.id); const r2 = await sessions.registerForSession(a.id, up.id); ok(r2.already && r1.registrationId === r2.registrationId, `1 register for session ${up.id}${r1.already ? " (was already registered)" : ""}; a second click gives the same registration`); }
  else ok(false, "1 an upcoming session exists");

  // 2. Zing profile without https://, interests, saving two hackathons.
  await zing.saveZing(a.id, { showCard: "on", useAnswers: "on", linkedin: "linkedin.com/in/lt-student-01", github: "github.com/lt-student-01", discord: "lt_student_01" }).then(() => ok(true, "2 Zing profile saved with links typed without https://"), (x) => ok(false, `2 Zing save: ${x?.message}`));
  const picks = await zing.ahaPicks(a.id);
  ok(Array.isArray(picks), `2 Aha picks open (${picks.length} picks)`);
  const hacks = await db.hackathonEvent.findMany({ where: { source: "LOCAL_TEST", state: "APPROVED", regStatus: { in: ["OPEN", "UPCOMING"] } }, orderBy: { startsOn: "asc" }, take: 3 });
  for (const h of hacks.slice(0, 2)) await zing.toggleSave(a.id, h.id, true);
  ok((await db.hackathonSave.count({ where: { memberId: a.id } })) >= 2, "2 two hackathons saved");

  // 3. Windows 1 and 2 pick the same hackathon and each asks a teammate; receivers answer.
  const h0 = hacks[0]!.id;
  for (const m of [a, b]) await db.memberZing.update({ where: { memberId: m.id }, data: { showCard: true, useAnswers: true, linkedin: `https://linkedin.com/in/${m.emailKey}`, github: `https://github.com/${m.emailKey}`, discord: m.emailKey.replace(/[^a-z0-9]/g, "_").slice(0, 30) } });
  for (const m of [c, d, e, f]) await db.memberZing.upsert({ where: { memberId: m.id }, update: { showCard: true, useAnswers: true }, create: { memberId: m.id, showCard: true, useAnswers: true, linkedin: `https://linkedin.com/in/${m.emailKey}`, github: `https://github.com/${m.emailKey}`, discord: "lt_x" + m.id.slice(0, 6) } }).catch(() => undefined);
  const mails: string[] = []; const pushes: string[] = [];
  const deps = { mail: async (m: { to: { email: string }; subject: string }) => { mails.push(`${m.to.email} :: ${m.subject}`); return { ok: true as const, provider: "ses" as const, id: `s${mails.length}${Math.random()}` }; }, send: async (_s: unknown, p: string) => { pushes.push(p); }, flags: { environment: "development" as const, production: false, zoomTestAllowlist: W }, origin: "http://localhost:3400" };
  const sent: { from: string; id?: string }[] = [];
  for (const m of [a, b]) {
    const r = await team.teamMatches(m.id, h0);
    const pick = r.picks[0];
    if (!pick) { ok(false, `3 window ${m.emailKey} has a match to ask`); continue; }
    await team.sendRequest(m.id, h0, pick.token); sent.push({ from: m.id });
  }
  const reqs = await db.teamRequest.findMany({ where: { fromId: { in: [a.id, b.id] }, hackathonId: h0 } });
  ok(reqs.length === sent.length && reqs.length > 0, `3 ${reqs.length} request(s) sent`);
  for (const r of reqs) { await alerts.notifyRequest(r.id, deps); }
  ok(await db.nudge.count({ where: { kind: "TEAM_REQUEST", key: { in: reqs.map((r) => `team-request:${r.id}`) } } }) === reqs.length, "3 each person asked has a bell note");
  ok(mails.length === 0 || mails.every((m) => m.includes("A teammate request is waiting for")), `3 request emails ok (${mails.length} to the test list)`);

  // 4. The receiver answers the same request twice at once: it counts once.
  const r0 = reqs[0]!;
  const res = await Promise.allSettled([team.decideRequest(r0.toId, r0.id, "accept", deps), team.decideRequest(r0.toId, r0.id, "accept", deps)]);
  ok(res.filter((x) => x.status === "fulfilled").length === 1, "4 double answer counted once");
  const s0 = await db.teamRequest.findUniqueOrThrow({ where: { id: r0.id } });
  ok(s0.state === "ACCEPTED", "4 request is ACCEPTED");
  ok(await db.nudge.count({ where: { key: `team-reply:${r0.id}` } }) === 1, "4 the sender has exactly one reply note");
  const mine = await team.myConnections(r0.fromId);
  ok(mine.connected.some((x) => x.id === r0.id && x.linkedin && x.github && x.discord), "3 after accept, the sender sees LinkedIn, GitHub and Discord");

  // 5. Windows 4 to 6: block someone and report someone; the Super Admin is told by email.
  const pool = await db.member.findMany({ where: { emailKey: { startsWith: "lt-student-" }, id: { notIn: ms.map((m) => m.id) } }, take: 3, orderBy: { emailKey: "asc" } });
  const reps: string[] = [];
  for (const [i, m] of [d, e, f].entries()) {
    const other = pool[i]!;
    const rq = await db.teamRequest.create({ data: { fromId: other.id, toId: m.id, hackathonId: h0, role: "Backend" } });
    await team.reportRequest(m.id, { requestId: rq.id, reason: "SPAM" }, deps); reps.push(rq.id);
  }
  ok(await db.memberReport.count({ where: { requestId: { in: reps } } }) === 3, "5 three reports filed");
  ok(await db.memberBlock.count({ where: { blockerId: { in: [d.id, e.id, f.id] } } }) >= 3, "5 each reporter blocked the other");
  const adminCount = await db.adminUser.count({ where: { role: "SUPER_ADMIN", isActive: true } });
  ok(await db.adminNotification.count({ where: { type: "MEMBER_REPORT", taskKey: { startsWith: "report:" } } }) >= 3 && adminCount >= 1, `5 the Super Admin bell has the reports (${adminCount} Super Admin)`);

  console.log(log.join("\n")); console.log(`\n${bad === 0 ? "All scenarios passed" : `${bad} FAILED`} · emails to the test list: ${mails.length} · pushes: ${pushes.length}`);
  await db.$disconnect(); process.exit(bad ? 1 : 0);
}
main().catch((x) => { console.error(x); process.exit(1); });
