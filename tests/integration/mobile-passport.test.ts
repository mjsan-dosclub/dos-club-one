import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { normaliseEmail } from "@/server/identity/resolve";
import { createMemberSession } from "@/server/identity/session";
import { MOBILE_SESSION_MS } from "@/server/mobile/token";
import { mobilePassport, passportFileFor, passportFileLink } from "@/server/mobile/passport";
import { GET as passportGET } from "@/app/api/mobile/passport/route";
import { POST as linkPOST } from "@/app/api/mobile/passport/file-link/route";
import { GET as fileGET } from "@/app/api/mobile/passport-file/route";
import { bulkStudents, resetData, seedMasters } from "../helpers";

// Board M25 (Passport), DC-296. Same data as the web page; the phone reads getPassport and downloads through a signed five-minute link.
const NOW = new Date("2026-12-05T10:00:00Z");
const bearer = async (id: string) => ({ authorization: `Bearer ${await createMemberSession(id, { ttlMs: MOBILE_SESSION_MS })}` });
let n = 0;

const mk = (tag: string, over: Record<string, unknown> = {}) => {
  n++;
  const email = `mpp-${tag}@example.test`;
  return db.member.create({ data: { name: `Pass ${tag}`, email, emailKey: normaliseEmail(email), status: "ACTIVE", registeredAt: new Date(), activatedAt: new Date("2026-12-04T00:00:00Z"), mobile: `+9190000${String(70000 + n)}`, yearOfStudy: "3rd year", courseStartYear: 2024, passOutYear: 2028, ...over } });
};

/** A member with everything the Passport asks for: student record, links, a skill, education and one certified session. */
async function complete(tag: string) {
  const m = await mk(tag);
  const masters = await seedMasters();
  await bulkStudents(masters, 1, () => ({ studentCode: `DOS-2026-8${String(n).padStart(4, "0")}`, email: `mpp-stu-${tag}@example.test`, phone: `+9190000${String(80000 + n)}`, linkedinUrl: "https://www.linkedin.com/in/sample", githubUrl: "https://github.com/sample" }));
  const st = await db.student.findFirstOrThrow({ where: { email: `mpp-stu-${tag}@example.test` } });
  await db.studentSkill.create({ data: { studentId: st.id, skillCode: "ARCH", selfLevel: 2 } });
  await db.member.update({ where: { id: m.id }, data: { studentId: st.id, degreeId: masters.degree.id, departmentId: masters.cse.id } });
  const contact = await db.osfStudents.create({ data: { email: m.email, full_name: "Pat" } });
  const e = await db.osfEpisodes.create({ data: { episode_number: 21, title: "Mobile passport session", certificate_title: "Mobile passport certificate", event_date: new Date("2026-11-20T00:00:00Z"), event_time: "7:00 PM - 8:00 PM", event_mode: "Online", presenter_name: "Sample Speaker", presenter_designation: "Software Engineer", is_active: true } });
  const reg = await db.osfEpisodeRegistrations.create({ data: { student_id: contact.id, episode_id: e.id } });
  const start = Date.parse("2026-11-20T13:30:00Z");
  await db.osfAttendanceParticipants.create({ data: { id: `mpp${m.id.slice(0, 8)}`, episode_id: e.id, registration_id: reg.id, join_time: new Date(start), leave_time: new Date(start + 3000 * 1000), duration_seconds: 3000, name: "Pat", match_method: "email" } as never });
  await db.certificate.create({ data: { certificateId: "OSF-MPPA-BBBB-2222", memberId: m.id, episodeId: e.id, episodeNumber: 21, recipientName: "PAT", certificateTitle: "Mobile passport certificate", sessionDate: new Date("2026-11-20T00:00:00Z"), seconds: 3000 } });
  return m;
}

async function wipe() {
  const ms = await db.member.findMany({ where: { emailKey: { startsWith: "mpp-" } }, select: { id: true } });
  const ids = ms.map((m) => m.id);
  await db.certificate.deleteMany({ where: { memberId: { in: ids } } });
  await db.memberSession.deleteMany({ where: { memberId: { in: ids } } });
  const eps = await db.osfEpisodes.findMany({ where: { title: "Mobile passport session" }, select: { id: true } });
  const epIds = eps.map((e) => e.id);
  await db.osfAttendanceParticipants.deleteMany({ where: { episode_id: { in: epIds } } });
  await db.osfAttendanceSyncs.deleteMany({ where: { episode_id: { in: epIds } } });
  await db.osfEpisodeRegistrations.deleteMany({ where: { episode_id: { in: epIds } } });
  await db.osfEpisodes.deleteMany({ where: { id: { in: epIds } } });
  await db.osfStudents.deleteMany({ where: { email: { startsWith: "mpp-" } } });
  await db.member.deleteMany({ where: { id: { in: ids } } });
  await db.student.deleteMany({ where: { email: { startsWith: "mpp-stu-" } } });
}

beforeEach(async () => {
  process.env.APP_ORIGIN = "https://one.example.test";
  await resetData();
  await wipe();
});
afterAll(wipe);

describe("mobile passport", () => {
  it("returns the web page's data, what is missing, and the public status address", async () => {
    const m = await mk("new");
    const p = await mobilePassport(m.id, NOW);
    if (p.status !== "active") throw new Error("expected an active passport");
    expect(p).toMatchObject({ header: { name: "Pass new", year: "3rd year", memberSince: "2026-12-04" }, counters: { sessions: 0, certificates: 0, skills: 0, hackathons: 0 }, canDownload: false, renewUrl: "https://one.example.test/renew" });
    expect(p.passportId).toMatch(/^DOSCLUB-PASS-/);
    expect(p.statusUrl).toBe(`https://osf.descienceosclub.com/verify/passport/${p.passportId}`);
    expect(p.missing).toHaveLength(5); // education, skills, LinkedIn, GitHub, certificate
  });

  it("a complete member sees sessions, skills and certificates with the speaker and can download", async () => {
    const m = await complete("full");
    const p = await mobilePassport(m.id, NOW);
    if (p.status !== "active") throw new Error("expected an active passport");
    expect(p.canDownload).toBe(true);
    expect(p.missing).toEqual([]);
    expect(p.counters).toMatchObject({ sessions: 1, certificates: 1, skills: 1 });
    expect(p.sessions[0]).toMatchObject({ title: "EP 21 · Mobile passport session", date: "2026-11-20", certificateId: "OSF-MPPA-BBBB-2222" });
    expect(p.certificates[0]).toMatchObject({ certificateId: "OSF-MPPA-BBBB-2222", speaker: "Sample Speaker, Software Engineer" });
    expect(p.skills[0]).toMatchObject({ label: "Self-reported", source: "Skills → My profile" });
  });

  it("a paused passport (membership ended) gives only the status and the renew address", async () => {
    const m = await mk("old", { expiresOn: new Date("2026-12-01") });
    expect(await mobilePassport(m.id, NOW)).toEqual({ status: "expired", renewUrl: "https://one.example.test/renew" });
  });

  it("the download link needs a complete passport, expires in 5 minutes, and a changed address is a 404", async () => {
    const incomplete = await mk("inc");
    await expect(passportFileLink(incomplete.id, NOW.getTime())).rejects.toMatchObject({ status: 409 });
    const m = await complete("link");
    const { url } = await passportFileLink(m.id, NOW.getTime());
    expect(url).not.toContain(m.id);
    const q = new URL(url).searchParams;
    expect((await passportFileFor(q, NOW.getTime()))?.memberId).toBe(m.id);
    expect(await passportFileFor(q, NOW.getTime() + 6 * 60 * 1000)).toBeNull();
    const other = new URLSearchParams(q);
    other.set("id", "DOSCLUB-PASS-2222-3333");
    expect(await passportFileFor(other, NOW.getTime())).toBeNull();
  });

  it("the routes: 401 without a session, 409 while incomplete, then a PDF from the signed link", async () => {
    expect((await passportGET(new Request("http://localhost/api/mobile/passport"))).status).toBe(401);
    expect((await linkPOST(new Request("http://localhost/api/mobile/passport/file-link", { method: "POST" }))).status).toBe(401);
    const inc = await mk("rt1");
    expect((await linkPOST(new Request("http://localhost/api/mobile/passport/file-link", { method: "POST", headers: await bearer(inc.id) }))).status).toBe(409);
    const m = await complete("rt2");
    const res = await passportGET(new Request("http://localhost/api/mobile/passport", { headers: await bearer(m.id) }));
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("no-store");
    const link = await linkPOST(new Request("http://localhost/api/mobile/passport/file-link", { method: "POST", headers: await bearer(m.id) }));
    const { url } = (await link.json()) as { url: string };
    const file = await fileGET(new Request(url));
    expect(file.status).toBe(200);
    expect(file.headers.get("content-type")).toBe("application/pdf");
    expect(new TextDecoder().decode((await file.arrayBuffer()).slice(0, 4))).toBe("%PDF");
    expect((await fileGET(new Request(`${url}x`))).status).toBe(404);
  });
});
