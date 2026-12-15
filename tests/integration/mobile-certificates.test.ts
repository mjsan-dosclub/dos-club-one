import { describe, it, expect, beforeEach, afterAll } from "vitest";
import { db } from "@/lib/db";
import { normaliseEmail } from "@/server/identity/resolve";
import { createMemberSession } from "@/server/identity/session";
import { MOBILE_SESSION_MS } from "@/server/mobile/token";
import { mobileCertificates, certificateFileLink, certificateFileFor } from "@/server/mobile/certificates";
import { GET as listGET } from "@/app/api/mobile/certificates/route";
import { POST as linkPOST } from "@/app/api/mobile/certificates/[id]/link/route";
import { GET as fileGET } from "@/app/api/mobile/certificate-file/route";

// Board M11 (Certificates), DC-288.
const NOW = Date.parse("2026-12-13T10:00:00+05:30");
const member = (over: Record<string, unknown> = {}) => db.member.create({ data: { name: "Meena Test", email: "meena@college.example.test", emailKey: normaliseEmail("meena@college.example.test"), status: "ACTIVE", registeredAt: new Date(), ...over } });
const cert = (memberId: string, n: number, over: Record<string, unknown> = {}) =>
  db.certificate.create({ data: { certificateId: `OSF-${"ABCD"}-${"EFGH"}-${String(n).padStart(4, "2")}`, memberId, episodeId: 1000 + n, episodeNumber: n, recipientName: "Meena Test", certificateTitle: `EP ${n} – Open Source Friday Participation Certificate`, sessionDate: new Date(`2026-11-${10 + n}T00:00:00Z`), seconds: 3000, issuedAt: new Date(`2026-11-${11 + n}T08:00:00Z`), ...over } });
const bearer = async (id: string) => ({ authorization: `Bearer ${await createMemberSession(id, { ttlMs: MOBILE_SESSION_MS })}` });
const ctx = (id: string) => ({ params: Promise.resolve({ id }) });

beforeEach(async () => {
  process.env.APP_ORIGIN = "https://one.example.test";
  for (const t of [db.osfAttendanceOverrides, db.osfAttendanceParticipants, db.osfAttendanceTasks, db.osfAttendanceSyncs, db.osfZoomRegistrationJobs, db.osfEpisodeRegistrations, db.osfEpisodeSpeakers, db.osfHallOfFame, db.osfEpisodes, db.osfStudents]) await (t as unknown as { deleteMany: () => Promise<unknown> }).deleteMany();
  await db.certificate.deleteMany();
  await db.memberSession.deleteMany();
  await db.invite.deleteMany();
  await db.identityLink.deleteMany();
  await db.member.deleteMany();
});

// Other test files clear members without clearing certificates, so leave none behind.
afterAll(async () => {
  await db.certificate.deleteMany();
  await db.memberSession.deleteMany();
});

describe("mobile certificates", () => {
  it("a registered past session with no Zoom report yet is listed as waiting, with its certificate title", async () => {
    const m = await member();
    const e = await db.osfEpisodes.create({ data: { episode_number: 21, title: "Episode 21", certificate_title: "EP 21 – Open Source Friday Participation Certificate", event_date: new Date("2026-12-04T00:00:00Z"), event_time: "7:00 PM - 8:00 PM", event_mode: "Online", zoom_meeting_id: "12345678901", is_active: true } });
    const s = await db.osfStudents.create({ data: { email: m.email, full_name: m.name } });
    await db.osfEpisodeRegistrations.create({ data: { student_id: s.id, episode_id: e.id } });
    const r = await mobileCertificates(m.id, NOW);
    expect(r.pending).toEqual([{ episode: 21, title: "EP 21 – Open Source Friday Participation Certificate", date: "2026-12-04" }]);
  });

  it("lists the student's own certificates newest session first, with the LinkedIn rows and name state", async () => {
    const m = await member();
    const other = await member({ email: "other@college.example.test", emailKey: normaliseEmail("other@college.example.test") });
    const a = await cert(m.id, 6), b = await cert(m.id, 9);
    await cert(other.id, 7);
    const r = await mobileCertificates(m.id, NOW);
    expect(r.nameConfirmed).toBe(false);
    expect(r.certificates.map((c) => c.id)).toEqual([b.certificateId, a.certificateId]);
    expect(r.certificates[0]).toMatchObject({ title: "EP 9 – Open Source Friday Participation Certificate", sessionDate: "2026-11-19", status: "ISSUED" });
    expect(r.certificates[0].linkedin.map((x) => x.label)).toEqual(["Name", "Issuing organization", "Issue date", "Credential ID", "Credential URL"]);
    expect(r.confirmNameUrl).toBe("https://one.example.test/certificates");
  });

  it("a revoked certificate is shown as revoked and cannot be downloaded", async () => {
    const m = await member();
    const c = await cert(m.id, 6, { status: "REVOKED", revokedAt: new Date(), revokedBy: "test", revokedReason: "test reason" });
    expect((await mobileCertificates(m.id, NOW)).certificates[0]).toMatchObject({ status: "REVOKED" });
    await expect(certificateFileLink(m.id, c.certificateId, "pdf", NOW)).rejects.toMatchObject({ status: 404 });
  });

  it("route: 401 without a phone session, 200 with one", async () => {
    const m = await member({ certificateNameConfirmedAt: new Date() });
    expect((await listGET(new Request("http://app.test/api/mobile/certificates"))).status).toBe(401);
    const r = await listGET(new Request("http://app.test/api/mobile/certificates", { headers: await bearer(m.id) }));
    expect(r.status).toBe(200);
    expect(await r.json()).toMatchObject({ certificates: [], pending: [], nameConfirmed: true });
  });

  it("a signed link opens the file for 5 minutes, only for that certificate and kind, and not when altered", async () => {
    const m = await member();
    const c = await cert(m.id, 6);
    const { url } = await certificateFileLink(m.id, c.certificateId, "png", NOW);
    expect(url.startsWith("https://one.example.test/api/mobile/certificate-file?")).toBe(true);
    expect(url).not.toContain(m.id);
    const q = new URL(url).searchParams;
    expect((await certificateFileFor(q, NOW + 4 * 60_000))?.certificateId).toBe(c.certificateId);
    expect(await certificateFileFor(q, NOW + 6 * 60_000)).toBeNull();
    const swapped = new URLSearchParams(q); swapped.set("kind", "pdf");
    expect(await certificateFileFor(swapped, NOW)).toBeNull();
    const other = new URLSearchParams(q); other.set("id", "OSF-ABCD-EFGH-3333");
    expect(await certificateFileFor(other, NOW)).toBeNull();
  });

  it("link route: 401, 404 for someone else's, 400 for a bad kind, 200 with a url", async () => {
    const m = await member();
    const other = await member({ email: "other@college.example.test", emailKey: normaliseEmail("other@college.example.test") });
    const mine = await cert(m.id, 6), theirs = await cert(other.id, 7);
    const post = async (id: string, kind: string, headers?: Record<string, string>) => linkPOST(new Request(`http://app.test/api/mobile/certificates/${id}/link?kind=${kind}`, { method: "POST", headers }), ctx(id));
    expect((await post(mine.certificateId, "pdf")).status).toBe(401);
    expect((await post(theirs.certificateId, "pdf", await bearer(m.id))).status).toBe(404);
    expect((await post(mine.certificateId, "exe", await bearer(m.id))).status).toBe(400);
    const ok = await post(mine.certificateId, "pdf", await bearer(m.id));
    expect(ok.status).toBe(200);
    expect(((await ok.json()) as { url: string }).url).toContain("kind=pdf");
  });

  it("file route: a good link returns the PDF, a bad one returns 404", async () => {
    const m = await member();
    const c = await cert(m.id, 6);
    const { url } = await certificateFileLink(m.id, c.certificateId, "pdf", Date.now());
    const ok = await fileGET(new Request(url));
    expect(ok.status).toBe(200);
    expect(ok.headers.get("content-type")).toBe("application/pdf");
    expect(ok.headers.get("cache-control")).toBe("private, no-store");
    expect((await fileGET(new Request(url.replace(/sig=[^&]+/, "sig=bad")))).status).toBe(404);
  });
});
