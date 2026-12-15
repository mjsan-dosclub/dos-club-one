// LOCAL TEST ONLY (DC-353): all fake students use team matching at once: ask for teammates, answer requests, race the same answer twice, then check the numbers.
// Usage: npx tsx --conditions=react-server scripts/local-test-flows.ts
// Runs only against dos_launch on this machine.
const URL_ = "postgresql://dos:dos-local-only@127.0.0.1:54329/dos_launch";

async function main() {
  process.env.DATABASE_URL = URL_;
  const { scriptClient } = await import("../prisma/client-for-scripts");
  const team = await import("../src/server/team");
  const zing = await import("../src/server/zing");
  const db = scriptClient(URL_);
  const members = await db.member.findMany({ where: { emailKey: { startsWith: "lt-student-" } }, select: { id: true, email: true }, orderBy: { emailKey: "asc" } });
  const events = await db.hackathonEvent.findMany({ where: { source: "LOCAL_TEST", state: "APPROVED", regStatus: { in: ["OPEN", "UPCOMING"] } }, orderBy: { startsOn: "asc" }, take: 3 });
  if (members.length < 10 || !events.length) throw new Error("Run scripts/local-test-world.ts first.");
  await db.teamRequest.deleteMany({ where: { hackathonId: { in: events.map((e) => e.id) } } });
  const outcome = new Map<string, number>();
  const tally = (k: string) => outcome.set(k, (outcome.get(k) ?? 0) + 1);
  const code = (e: unknown) => (e && typeof e === "object" && "status" in e ? `HTTP ${(e as { status: number }).status}` : `ERROR ${e instanceof Error ? e.message.slice(0, 60) : e}`);
  const t0 = Date.now();

  // 1. Every student looks at Aha picks and at the matches for the first hackathon, then asks the top match, all at once.
  await Promise.all(members.map(async (m) => {
    try { await zing.ahaPicks(m.id); tally("aha picks ok"); } catch (e) { tally(`aha picks ${code(e)}`); }
    try {
      const r = await team.teamMatches(m.id, events[0]!.id);
      tally(r.off ? "matches off (card not ready)" : `matches ok (${r.picks.length ? "has picks" : "no picks"})`);
      if (r.picks[0]) { await team.sendRequest(m.id, events[0]!.id, r.picks[0].token); tally("request sent"); }
    } catch (e) { tally(`matches/send ${code(e)}`); }
  }));

  // 2. Everyone answers what they received; each answer is sent twice at the same moment (a double click): exactly one must win.
  let doubleWins = 0, doubleBad = 0;
  await Promise.all(members.map(async (m, i) => {
    const c = await team.myConnections(m.id);
    for (const rq of c.received) {
      const action = i % 3 === 0 ? "decline" : "accept";
      const results = await Promise.allSettled([team.decideRequest(m.id, rq.id, action), team.decideRequest(m.id, rq.id, action)]);
      const wins = results.filter((x) => x.status === "fulfilled").length;
      if (wins === 1) doubleWins++; else doubleBad++;
    }
  }));

  // 3. Checks on the saved numbers.
  const all = await db.teamRequest.findMany({ where: { hackathonId: { in: events.map((e) => e.id) } } });
  const byState = new Map<string, number>();
  for (const r of all) byState.set(r.state, (byState.get(r.state) ?? 0) + 1);
  const pendingPerSender = new Map<string, number>();
  for (const r of all.filter((x) => x.state === "PENDING")) pendingPerSender.set(r.fromId, (pendingPerSender.get(r.fromId) ?? 0) + 1);
  const { LIMITS } = await import("../src/lib/validation/zing");
  const overLimit = [...pendingPerSender.values()].filter((n) => n > LIMITS.openRequests).length;
  const selfAsk = all.filter((r) => r.fromId === r.toId).length;
  const accepted = all.filter((r) => r.state === "ACCEPTED");
  let contactsShown = 0;
  for (const r of accepted.slice(0, 20)) { const c = await team.myConnections(r.fromId); if (c.connected.length) contactsShown++; }

  console.log(`Flows finished in ${((Date.now() - t0) / 1000).toFixed(1)} s for ${members.length} students\n`);
  for (const [k, v] of [...outcome].sort()) console.log(`  ${String(v).padStart(4)}  ${k}`);
  console.log(`\nRequests saved: ${all.length} (${[...byState].map(([k, v]) => `${v} ${k.toLowerCase()}`).join(", ") || "none"})`);
  console.log(`Double-answer races: ${doubleWins} had exactly one winner, ${doubleBad} did not`);
  console.log(`Students over the open-request limit: ${overLimit}; requests to oneself: ${selfAsk}; accepted pairs that show contacts (first ${Math.min(20, accepted.length)}): ${contactsShown}`);
  const bad = doubleBad + overLimit + selfAsk + (accepted.length && contactsShown < Math.min(20, accepted.length) ? 1 : 0);
  await db.$disconnect();
  console.log(bad ? `\nPROBLEMS FOUND: ${bad}` : "\nAll checks passed.");
  process.exit(bad ? 1 : 0);
}
main().catch((e) => { console.error(e instanceof Error ? e.message : e); process.exit(1); });

export {};
