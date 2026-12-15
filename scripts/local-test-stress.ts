// LOCAL TEST ONLY (DC-353): signs in every fake student at once and walks the student pages several times, then checks the answers.
// Usage: npx tsx scripts/local-test-stress.ts [--base=http://localhost:3400] [--students=80] [--rounds=3]
// Needs the app running with ONE_LOCAL_TEST=1 on the dos_launch database (see scripts/local-test-world.ts). Refuses any base that is not localhost.
const arg = (n: string, d: string) => process.argv.find((a) => a.startsWith(`--${n}=`))?.split("=")[1] ?? d;
const BASE = arg("base", "http://localhost:3400");
const STUDENTS = Number(arg("students", "80"));
const ROUNDS = Number(arg("rounds", "3"));
const PAGES = ["/home", "/student", "/student/profile", "/student/career-plan", "/student/internships", "/zing", "/sessions", "/certificates", "/progress", "/community", "/notifications", "/passport", "/billing"];

type Hit = { who: string; path: string; status: number; ms: number; note?: string };

async function signIn(n: number): Promise<{ cookie: string; email: string }> {
  const email = `lt-student-${String(n).padStart(2, "0")}@example.test`;
  const res = await fetch(`${BASE}/api/dev-login?email=${encodeURIComponent(email)}`, { redirect: "manual" });
  const cookie = (res.headers.getSetCookie?.() ?? []).map((c) => c.split(";")[0]).find((c) => c?.startsWith("dos_member_session="));
  if (res.status !== 307 || !cookie) throw new Error(`sign-in failed for ${email}: HTTP ${res.status}`);
  return { cookie, email };
}

async function walk(n: number, hits: Hit[]) {
  const { cookie, email } = await signIn(n);
  for (let round = 0; round < ROUNDS; round++) {
    for (const path of PAGES) {
      const t = Date.now();
      let status = 0, note: string | undefined;
      try {
        const res = await fetch(`${BASE}${path}`, { headers: { cookie }, redirect: "manual" });
        status = res.status;
        const body = status === 200 ? await res.text() : "";
        // Another student's sign-in name must never appear on this student's page.
        const other = body.match(/lt-student-(\d\d)@example\.test/g)?.find((m) => m !== email);
        if (other) note = `shows another student: ${other}`;
        if (/Application error|Something went wrong/i.test(body)) note = "error page text";
      } catch (e) { note = e instanceof Error ? e.message : "fetch failed"; }
      hits.push({ who: email, path, status, ms: Date.now() - t, note });
    }
  }
}

async function main() {
  if (!/^https?:\/\/(localhost|127\.0\.0\.1)[:/]/.test(BASE)) throw new Error("local-test-stress refuses a base URL that is not localhost");
  const hits: Hit[] = [];
  const started = Date.now();
  await Promise.all(Array.from({ length: STUDENTS }, (_, i) => walk(i + 1, hits)));
  const by = new Map<string, Hit[]>();
  for (const h of hits) by.set(h.path, [...(by.get(h.path) ?? []), h]);
  const p95 = (a: number[]) => [...a].sort((x, y) => x - y)[Math.floor(a.length * 0.95)] ?? 0;
  console.log(`${STUDENTS} students x ${ROUNDS} rounds x ${PAGES.length} pages = ${hits.length} requests in ${((Date.now() - started) / 1000).toFixed(1)} s\n`);
  console.log("page".padEnd(24), "ok".padStart(5), "other".padStart(6), "p95 ms".padStart(8));
  for (const [path, list] of by) {
    const ok = list.filter((h) => h.status === 200).length;
    console.log(path.padEnd(24), String(ok).padStart(5), String(list.length - ok).padStart(6), String(p95(list.map((h) => h.ms))).padStart(8));
  }
  const problems = hits.filter((h) => h.note || (h.status !== 200 && h.status !== 307));
  console.log(`\nProblems: ${problems.length}`);
  for (const h of problems.slice(0, 25)) console.log(`  ${h.who} ${h.path} HTTP ${h.status} ${h.note ?? ""}`);
  const redirects = hits.filter((h) => h.status === 307).map((h) => h.path);
  if (redirects.length) console.log(`Redirects (307): ${[...new Set(redirects)].join(", ")}`);
  process.exit(problems.length ? 1 : 0);
}
main().catch((e) => { console.error(e instanceof Error ? e.message : e); process.exit(1); });

export {};
