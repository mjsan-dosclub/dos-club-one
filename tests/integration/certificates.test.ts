import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { db } from "@/lib/db";
import { makeAdmin, resetData } from "../helpers";
import { normaliseEmail } from "@/server/identity/resolve";
import { changeCertificateName, confirmCertificateName, getOwnCertificate, certificateForLink, emailSpeakerCertificateLink, getSpeakerCertificate, issueCertificates, issueRoster, issueSpeakerCertificates, renameSpeakerCertificate, listMemberCertificates, previewFace, revokeCertificate, verifyCertificate } from "@/server/certificates";
import { renderCertificatePdf, renderCertificatePng } from "@/server/certificate/render";
import type { SessionAdmin } from "@/server/auth/session";
import type { EmailMessage, SendResult } from "@/server/email/send";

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
  for (const m of [db.osfAttendanceAudit, db.osfAttendanceOverrides, db.osfAttendanceParticipants, db.osfAttendanceTasks, db.osfAttendanceSyncs, db.osfZoomRegistrationJobs, db.osfEpisodeRegistrations, db.osfEpisodeSpeakers, db.osfHallOfFame, db.osfEpisodes, db.osfSpeakers, db.osfStudents]) await (m as unknown as { deleteMany: () => Promise<unknown> }).deleteMany();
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

describe("speaker recognition certificates (DC-053 I)", () => {
  async function speaker(name: string, link = true) {
    const sp = await db.osfSpeakers.create({ data: { name } });
    if (link) await db.osfEpisodeSpeakers.create({ data: { episode_id: ep, speaker_id: sp.id } });
    return sp;
  }
  it("CRS01 one Recognition certificate for each linked speaker, safe to repeat; an unlinked speaker gets none", async () => {
    const a = await speaker("Meena Speaker");
    await speaker("Not Linked", false);
    expect((await issueRoster(su, ep)).speakersReady).toBe(1);
    expect((await issueSpeakerCertificates(su, ep)).issued).toBe(1);
    expect((await issueSpeakerCertificates(su, ep)).issued).toBe(0);
    const c = await db.certificate.findFirstOrThrow({ where: { kind: "RECOGNITION" } });
    expect(c).toMatchObject({ speakerId: a.id, memberId: null, recipientName: "Meena Speaker", episodeNumber: 21, certificateTitle: "Docs as Code: a live walkthrough", seconds: 0 });
    expect((await issueRoster(su, ep)).speakers[0]!.state).toBe("issued");
  });
  it("CRS02 only a Super Admin; blocked events refuse; a speaker who also attended gets two separate certificates", async () => {
    const sp = await speaker("Asha Both");
    const admin2 = asSession((await makeAdmin("ADMIN")).admin);
    await expect(issueSpeakerCertificates(admin2, ep)).rejects.toThrow(/Only a Super Admin/);
    await db.osfEpisodes.update({ where: { id: ep }, data: { is_test: true } });
    await expect(issueSpeakerCertificates(su, ep)).rejects.toThrow(/test event/);
    await db.osfEpisodes.update({ where: { id: ep }, data: { is_test: false } });
    await attendee(1, 3000);
    await issueCertificates(su, ep);
    await issueSpeakerCertificates(su, ep);
    expect(await db.certificate.count({ where: { episodeId: ep } })).toBe(2);
    expect(sp.id).toBeGreaterThan(0);
  });
  it("CRS03 Verify names the speaker as recipient with the right kind and no separate speaker line; students cannot fetch it; admin download is Super Admin only", async () => {
    await speaker("Meena Speaker");
    await issueSpeakerCertificates(su, ep);
    const c = await db.certificate.findFirstOrThrow({ where: { kind: "RECOGNITION" } });
    const v = await verifyCertificate(c.certificateId, "9.9.9.5");
    expect(v).toMatchObject({ state: "valid", kind: "RECOGNITION", recipientName: "MEENA SPEAKER", speaker: null });
    const m = (await attendee(2, 3000)).m!;
    await expect(getOwnCertificate(m.id, c.certificateId)).rejects.toThrow(/not found/);
    const admin2 = asSession((await makeAdmin("ADMIN")).admin);
    await expect(getSpeakerCertificate(admin2, ep, c.certificateId)).rejects.toThrow(/Only a Super Admin/);
    await expect(getSpeakerCertificate(su, ep + 1, c.certificateId)).rejects.toThrow(/not found/);
    expect((await getSpeakerCertificate(su, ep, c.certificateId)).certificateId).toBe(c.certificateId);
  });
  it("CRS04 a name fix needs a reason and is audited; revoke works as for students; the face renders", async () => {
    await speaker("Meena Spaker");
    await issueSpeakerCertificates(su, ep);
    const c = await db.certificate.findFirstOrThrow({ where: { kind: "RECOGNITION" } });
    await expect(renameSpeakerCertificate(su, c.certificateId, "Meena Speaker", "")).rejects.toThrow(/reason/i);
    await renameSpeakerCertificate(su, c.certificateId, "Meena Speaker", "Typo in the speaker record");
    expect((await db.certificate.findUniqueOrThrow({ where: { id: c.id } })).recipientName).toBe("Meena Speaker");
    expect(await db.auditLog.count({ where: { action: "certificate.name_change", reason: "Typo in the speaker record" } })).toBe(1);
    const png = await renderCertificatePng({ kind: "RECOGNITION", certificateId: c.certificateId, recipientName: "Meena Speaker", certificateTitle: "Docs", sessionDate: "2026-12-04" });
    expect(png.subarray(0, 4).toString("hex")).toBe("89504e47");
    await revokeCertificate(su, c.certificateId, "Issued in error");
    expect((await issueSpeakerCertificates(su, ep)).issued).toBe(0);
    await expect(getSpeakerCertificate(su, ep, c.certificateId)).rejects.toThrow(/not found/);
  });
});

describe("speaker's private link", () => {
  const live = { environment: "production" as const, production: true, zoomTestAllowlist: [] as string[] };
  async function issued() {
    const sp = await db.osfSpeakers.create({ data: { name: "Meena Speaker" } });
    await db.osfEpisodeSpeakers.create({ data: { episode_id: ep, speaker_id: sp.id } });
    await issueSpeakerCertificates(su, ep);
    return db.certificate.findFirstOrThrow({ where: { kind: "RECOGNITION" } });
  }
  const capture = () => {
    const sent: { to: string; text: string }[] = [];
    return { sent, deps: { flags: live, origin: "https://one.example.test", mail: async (m: { to: { email: string }; text: string }) => { sent.push({ to: m.to.email, text: m.text }); return { ok: true as const, provider: "ses" as const, id: "m1" }; } } };
  };
  const tokenOf = (text: string) => /speaker-certificate\/([A-Za-z0-9_-]+)/.exec(text)![1]!;

  it("CRL01 the speaker is emailed a private link that opens only their certificate; only a hash is stored", async () => {
    const c = await issued();
    const { sent, deps } = capture();
    await emailSpeakerCertificateLink(su, ep, c.certificateId, "Speaker@Example.test", {}, deps);
    expect(sent).toHaveLength(1);
    expect(sent[0]!.to).toBe("speaker@example.test");
    const t = tokenOf(sent[0]!.text);
    const row = await db.certificate.findUniqueOrThrow({ where: { id: c.id } });
    expect(row.linkTokenHash).not.toBe(t);
    expect(row.linkTokenHash).toHaveLength(64);
    expect(row).toMatchObject({ linkSentTo: "speaker@example.test" });
    const r = await certificateForLink(t, "9.9.8.1");
    expect(r.state === "ok" && r.cert.certificateId).toBe(c.certificateId);
    expect(sent[0]!.text).toContain("https://osf.descienceosclub.com/verify/");
  });
  it("CRL02 a new link replaces the old one; a revoked certificate's link stops working; guesses find nothing", async () => {
    const c = await issued();
    const { sent, deps } = capture();
    await emailSpeakerCertificateLink(su, ep, c.certificateId, "s@example.test", {}, deps);
    await emailSpeakerCertificateLink(su, ep, c.certificateId, "s@example.test", {}, deps);
    const [first, second] = sent.map((m) => tokenOf(m.text));
    expect((await certificateForLink(first!, "9.9.8.2")).state).toBe("none");
    expect((await certificateForLink(second!, "9.9.8.2")).state).toBe("ok");
    expect((await certificateForLink("A".repeat(43), "9.9.8.2")).state).toBe("none");
    expect((await certificateForLink("short", "9.9.8.2")).state).toBe("none");
    await revokeCertificate(su, c.certificateId, "Issued in error");
    expect((await certificateForLink(second!, "9.9.8.2")).state).toBe("none");
  });
  it("CRL03 only a Super Admin; a bad address is refused; a failed send stores no link", async () => {
    const c = await issued();
    const { deps } = capture();
    const admin2 = asSession((await makeAdmin("ADMIN")).admin);
    await expect(emailSpeakerCertificateLink(admin2, ep, c.certificateId, "s@example.test", {}, deps)).rejects.toThrow(/Only a Super Admin/);
    await expect(emailSpeakerCertificateLink(su, ep, c.certificateId, "not-an-email", {}, deps)).rejects.toThrow(/valid email/);
    await expect(emailSpeakerCertificateLink(su, ep, c.certificateId, "s@example.test", {}, { ...deps, mail: async () => ({ ok: false as const, reason: "unavailable" as const }) })).rejects.toThrow(/could not be sent/);
    expect((await db.certificate.findUniqueOrThrow({ where: { id: c.id } })).linkTokenHash).toBeNull();
  });
  it("CRL04 outside the live site, or on a test event, only the test list receives it", async () => {
    const c = await issued();
    const { sent, deps } = capture();
    const preview = { environment: "preview" as const, production: false, zoomTestAllowlist: ["owner@example.test"] };
    await expect(emailSpeakerCertificateLink(su, ep, c.certificateId, "s@example.test", {}, { ...deps, flags: preview })).rejects.toThrow(/test list/);
    await emailSpeakerCertificateLink(su, ep, c.certificateId, "owner@example.test", {}, { ...deps, flags: preview });
    expect(sent).toHaveLength(1);
  });
  it("CRL05 lookups of links are rate limited per address", async () => {
    let last = "";
    for (let i = 0; i < 61; i++) last = (await certificateForLink("B".repeat(43), "9.9.8.9")).state;
    expect(last).toBe("limited");
  });
});

describe("certificate issued email (DC-209)", () => {
  const sent: EmailMessage[] = [];
  const mail = async (m: EmailMessage): Promise<SendResult> => { sent.push(m); return { ok: true, provider: "ses", id: "ses-c" }; };
  const live = { environment: "production" as const, production: true, zoomTestAllowlist: [] };
  beforeEach(() => { sent.length = 0; });

  it("CRI30 each student who gets a certificate is emailed once; a repeat issue sends nothing; a failed send does not stop the issue", async () => {
    await attendee(1, 2700);
    await attendee(2, 2700);
    await db.osfEpisodes.update({ where: { id: ep }, data: { is_test: false } });
    const failing = async (): Promise<SendResult> => { throw new Error("smtp down"); };
    expect((await issueCertificates(su, ep, {}, { mail: failing, origin: "https://one.example.test", flags: live })).issued).toBe(2);
    await db.certificate.deleteMany();
    expect((await issueCertificates(su, ep, {}, { mail, origin: "https://one.example.test", flags: live })).issued).toBe(2);
    expect(sent.map((m) => m.to.email).sort()).toEqual(["s1@example.test", "s2@example.test"]);
    expect(sent[0]!.subject).toContain("Docs as Code: a live walkthrough");
    expect(sent[0]!.text).toContain("https://one.example.test/certificates");
    expect(sent[0]!.text).toContain("https://osf.descienceosclub.com/verify/OSF-");
    sent.length = 0;
    expect((await issueCertificates(su, ep, {}, { mail, origin: "https://one.example.test", flags: live })).issued).toBe(0);
    expect(sent).toHaveLength(0);
  });
  it("CRI31 nobody is emailed from a test event, or off the live site unless the address is on the test list", async () => {
    await attendee(1, 2700);
    await attendee(2, 2700);
    await db.osfEpisodes.update({ where: { id: ep }, data: { is_test: true } });
    await issueCertificates(su, ep, {}, { mail, origin: "https://one.example.test", flags: live }).catch(() => undefined);
    await db.osfEpisodes.update({ where: { id: ep }, data: { is_test: false } });
    await issueCertificates(su, ep, {}, { mail, origin: "https://one.example.test", flags: { environment: "development", production: false, zoomTestAllowlist: ["s2@example.test"] } });
    expect(sent.map((m) => m.to.email)).toEqual(["s2@example.test"]);
  });
});
