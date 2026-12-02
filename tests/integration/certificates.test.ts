import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { db } from "@/lib/db";
import { makeAdmin, resetData } from "../helpers";
import { normaliseEmail } from "@/server/identity/resolve";
import { changeCertificateName, confirmCertificateName, getOwnCertificate, issueCertificates, issueRoster, listMemberCertificates, previewFace, revokeCertificate, verifyCertificate } from "@/server/certificates";
import { renderCertificatePdf, renderCertificatePng } from "@/server/certificate/render";
import type { SessionAdmin } from "@/server/auth/session";

const asSession = (a: { id: string; email: string; name: string; role: SessionAdmin["role"] }): SessionAdmin => ({ id: a.id, email: a.email, name: a.name, role: a.role, totpEnabled: true, canExport: false });
let su: SessionAdmin;
let ep: number;

async function attendee(n: number, minutes: number | null, opts: { member?: boolean; name?: boolean } = {}) {
  const email = `s${n}@example.test`;
  const st = await db.osfStudents.create({ data: { email, full_name: `Student ${n}` } });
  const reg = await db.osfEpisodeRegistrations.create({ data: { student_id: st.id, episode_id: ep } });
  if (minutes !== null) await db.osfAttendanceParticipants.create({ data: { id: `p${n}`, episode_id: ep, registration_id: reg.id, join_time: new Date("2026-12-04T13:30:00Z"), leave_time: new Date(Date.parse("2026-12-04T13:30:00Z") + minutes * 1000), duration_seconds: minutes, name: `Student ${n}`, match_method: "email" } as never });
  const m = opts.member === false ? null : await db.member.create({ data: { name: `Student ${n}`, email, emailKey: normaliseEmail(email), status: "ACTIVE", registeredAt: new Date(), ...(opts.name === false ? {} : { certificateName: `Student ${n} Named`, certificateNameConfirmedAt: new Date() }) } });
  return { st, reg, m };
}

beforeEach(async () => {
  await resetData();
  await db.certificate.deleteMany();
  await db.memberSession.deleteMany();
  await db.invite.deleteMany();
  await db.identityLink.deleteMany();
  await db.member.deleteMany();
  for (const m of [db.osfAttendanceAudit, db.osfAttendanceOverrides, db.osfAttendanceParticipants, db.osfAttendanceTasks, db.osfAttendanceSyncs, db.osfZoomRegistrationJobs, db.osfEpisodeRegistrations, db.osfEpisodeSpeakers, db.osfHallOfFame, db.osfEpisodes, db.osfStudents]) await (m as unknown as { deleteMany: () => Promise<unknown> }).deleteMany();
  su = asSession((await makeAdmin("SUPER_ADMIN")).admin);
  ep = (await db.osfEpisodes.create({ data: { episode_number: 21, title: "Docs as Code", certificate_title: "Docs as Code: a live walkthrough", event_date: new Date("2026-12-04T00:00:00Z"), event_time: "7:00 PM - 8:00 PM", event_mode: "Online", presenter_name: "Meena Speaker" } })).id;
});

afterEach(async () => {
  await db.certificate.deleteMany(); // certificates keep their member (no cascade), so later test files can clear members
});

describe("certificate name", () => {
  it("CRI01 the student confirms the name once; afterwards only a Super Admin changes it, with a reason, and issued certificates follow", async () => {
    const { m } = await attendee(1, 3000, { name: false });
    await confirmCertificateName(m!.id, "Asha Ramakrishnan");
    await expect(confirmCertificateName(m!.id, "Someone Else")).rejects.toThrow(/already confirmed/);
    await issueCertificates(su, ep);
    const admin2 = asSession((await makeAdmin("ADMIN")).admin);
    await expect(changeCertificateName(admin2, m!.id, "New Name", "typo")).rejects.toThrow(/Only a Super Admin/);
    await expect(changeCertificateName(su, m!.id, "New Name", "")).rejects.toThrow(/reason/i);
    await changeCertificateName(su, m!.id, "Asha R Krishnan", "Spelling corrected on request");
    expect((await db.certificate.findFirstOrThrow()).recipientName).toBe("Asha R Krishnan");
    expect(await db.auditLog.count({ where: { action: "certificate.name_change", reason: "Spelling corrected on request" } })).toBe(1);
  });
});

describe("issuing (DC-053 D)", () => {
  it("CRI10 only students with 40:00 or more, a One account and a confirmed name are ready; 39:59 is not", async () => {
    await attendee(1, 2400);
    await attendee(2, 2399);
    await attendee(3, 3000, { member: false });
    await attendee(4, 3000, { name: false });
    const r = await issueRoster(su, ep);
    expect(r.rows.map((x) => x.state)).toEqual(["ready", "under_40", "no_member", "no_name"]);
    expect(r.ready).toBe(1);
  });
  it("CRI11 issuing is idempotent, freezes the text, and records who issued it", async () => {
    const { m } = await attendee(1, 2700);
    expect((await issueCertificates(su, ep)).issued).toBe(1);
    expect((await issueCertificates(su, ep)).issued).toBe(0);
    const c = await db.certificate.findFirstOrThrow();
    expect(c).toMatchObject({ memberId: m!.id, episodeNumber: 21, certificateTitle: "Docs as Code: a live walkthrough", recipientName: "Student 1 Named", seconds: 2700, issuedBy: su.id, status: "ISSUED" });
    expect(c.certificateId).toMatch(/^OSF-[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}$/);
    await db.osfEpisodes.update({ where: { id: ep }, data: { certificate_title: "Edited later", event_date: new Date("2026-12-11T00:00:00Z") } });
    const again = await db.certificate.findFirstOrThrow();
    expect(again.certificateTitle).toBe("Docs as Code: a live walkthrough");
    expect(again.sessionDate.toISOString().slice(0, 10)).toBe("2026-12-04");
  });
  it("CRI12 only a Super Admin; an event with no title or number, or a test event, cannot issue", async () => {
    await attendee(1, 3000);
    const admin2 = asSession((await makeAdmin("ADMIN")).admin);
    await expect(issueCertificates(admin2, ep)).rejects.toThrow(/Only a Super Admin/);
    await db.osfEpisodes.update({ where: { id: ep }, data: { certificate_title: null } });
    await expect(issueCertificates(su, ep)).rejects.toThrow(/certificate title/);
    await db.osfEpisodes.update({ where: { id: ep }, data: { certificate_title: "T", episode_number: null } });
    await expect(issueCertificates(su, ep)).rejects.toThrow(/episode number/);
    await db.osfEpisodes.update({ where: { id: ep }, data: { episode_number: 21, is_test: true } });
    await expect(issueCertificates(su, ep)).rejects.toThrow(/test event/);
    expect(await db.certificate.count()).toBe(0);
  });
  it("CRI13 a revoked certificate needs a reason, shows Revoked, and is not issued again", async () => {
    await attendee(1, 3000);
    await issueCertificates(su, ep);
    const c = await db.certificate.findFirstOrThrow();
    await expect(revokeCertificate(su, c.certificateId, "")).rejects.toThrow(/reason/i);
    await revokeCertificate(su, c.certificateId, "Issued in error");
    await expect(revokeCertificate(su, c.certificateId, "Again")).rejects.toThrow(/already revoked/);
    expect((await verifyCertificate(c.certificateId, "9.9.9.1")).state).toBe("revoked");
    expect((await issueCertificates(su, ep)).issued).toBe(0);
    expect((await issueRoster(su, ep)).rows[0]!.state).toBe("revoked");
    expect(await db.auditLog.count({ where: { action: "certificate.revoke", reason: "Issued in error" } })).toBe(1);
  });
  it("CRI14 preview needs no certificate to exist and carries a fake ID", async () => {
    await attendee(1, 3000);
    const f = await previewFace(su, ep);
    expect(f.certificateId).toBe("OSF-XXXX-XXXX-XXXX");
    expect(await db.certificate.count()).toBe(0);
  });
});

describe("holder and public access", () => {
  it("CRI20 a student sees and downloads only their own issued certificate", async () => {
    const a = await attendee(1, 3000);
    const b = await attendee(2, 3000);
    await issueCertificates(su, ep);
    const mine = await listMemberCertificates(a.m!.id);
    expect(mine).toHaveLength(1);
    await expect(getOwnCertificate(b.m!.id, mine[0]!.certificateId)).rejects.toThrow(/not found/);
    expect((await getOwnCertificate(a.m!.id, mine[0]!.certificateId)).certificateId).toBe(mine[0]!.certificateId);
    await revokeCertificate(su, mine[0]!.certificateId, "Issued in error");
    await expect(getOwnCertificate(a.m!.id, mine[0]!.certificateId)).rejects.toThrow(/not found/);
  });
  it("CRI21 Verify shows name in capitals, title, episode, date, speaker; no minutes; a stranger's guess finds nothing; lookups are rate limited", async () => {
    await attendee(1, 3000);
    await issueCertificates(su, ep);
    const c = await db.certificate.findFirstOrThrow();
    const v = await verifyCertificate(c.certificateId.toLowerCase(), "9.9.9.2");
    expect(v).toMatchObject({ state: "valid", recipientName: "STUDENT 1 NAMED", episodeNumber: 21, sessionDate: "2026-12-04", speaker: "Meena Speaker", certificateTitle: "Docs as Code: a live walkthrough" });
    expect(JSON.stringify(v)).not.toMatch(/seconds|minutes|3000|memberId|s1@example/);
    expect((await verifyCertificate("OSF-AAAA-BBBB-CCCC", "9.9.9.3")).state).toBe("not_found");
    let last = "";
    for (let i = 0; i < 31; i++) last = (await verifyCertificate("OSF-AAAA-BBBB-CCCC", "9.9.9.4")).state;
    expect(last).toBe("limited");
  });
});

describe("files", () => {
  it("CRI30 PNG and PDF are produced from the template", async () => {
    const face = { certificateId: "OSF-7K4Q-9M2X-TD6B", recipientName: "Asha Ramakrishnan", certificateTitle: "Docs as Code", sessionDate: "2026-12-04" };
    const png = await renderCertificatePng(face);
    expect(png.subarray(0, 8).toString("hex")).toBe("89504e470d0a1a0a");
    const pdf = await renderCertificatePdf(face, "EP 21 Open Source Friday Participation Certificate");
    expect(Buffer.from(pdf.subarray(0, 5)).toString()).toBe("%PDF-");
  }, 30_000);
});

describe("student sees the certificate in the Events list (canvas 09)", () => {
  it("CRI22 Download once issued, not before", async () => {
    const { listSessions } = await import("@/server/student-sessions");
    const a = await attendee(1, 3000);
    const now = Date.parse("2026-12-05T10:00:00+05:30");
    expect((await listSessions(a.m!.id, now))[0]!.certificate).toBe("eligible");
    await issueCertificates(su, ep);
    expect((await listSessions(a.m!.id, now))[0]!.certificate).toBe("download");
  });
});
