import "server-only";
import { db } from "@/lib/db";
import { z } from "zod";
import { sessionDateLong, verifyUrl, certificateNameSchema, earnsCertificate, newCertificateId, printedName, reasonSchema } from "@/lib/certificate";
import type { SessionAdmin } from "./auth/session";
import { audit } from "./audit";
import { hit } from "./auth/rate-limit";
import { randomToken, sha256Hex } from "./auth/crypto";
import { sendEmail, type EmailMessage, type SendResult } from "./email/send";
import { certificateIssued, emailAssets, speakerCertificate } from "./email/templates";
import { runtimeFlags, zoomMayRegister, type RuntimeFlags } from "./runtime-flags";
import { HttpError } from "./http";
import { attendanceOf } from "./student-sessions";

// Certificates (M3c step 2, DC-053 D to F, DC-055). Participation only here; speaker recognition is step 3.
type Meta = { ip?: string | null; userAgent?: string | null };
const day = (d: Date | null) => (d ? d.toISOString().slice(0, 10) : "");
const requireSuper = (a: SessionAdmin) => {
  if (a.role !== "SUPER_ADMIN") throw new HttpError(403, "Only a Super Admin can issue certificates");
};
const parse = <T,>(r: { success: true; data: T } | { success: false; error: { issues: { message: string }[] } }): T => {
  if (!r.success) throw new HttpError(422, r.error.issues[0]?.message ?? "Invalid input");
  return r.data;
};

// ---- the student's name (rule: confirmed once by the student, afterwards only Super Admin) ----
export async function confirmCertificateName(memberId: string, name: string) {
  const v = parse(certificateNameSchema.safeParse(name));
  const m = await db.member.findUnique({ where: { id: memberId }, select: { certificateNameConfirmedAt: true, status: true } });
  if (!m || m.status === "DEACTIVATED") throw new HttpError(403, "Not allowed");
  if (m.certificateNameConfirmedAt) throw new HttpError(409, "Your certificate name is already confirmed. Ask a Super Admin to change it.");
  await db.member.update({ where: { id: memberId }, data: { certificateName: v, certificateNameConfirmedAt: new Date() } });
}

export async function changeCertificateName(actor: SessionAdmin, memberId: string, name: string, reason: string, meta: Meta = {}) {
  requireSuper(actor);
  const v = parse(certificateNameSchema.safeParse(name));
  const why = parse(reasonSchema.safeParse(reason));
  await db.$transaction(async (tx) => {
    const m = await tx.member.findUnique({ where: { id: memberId }, select: { certificateName: true } });
    if (!m) throw new HttpError(404, "Student not found");
    await tx.member.update({ where: { id: memberId }, data: { certificateName: v, certificateNameConfirmedAt: new Date() } });
    const r = await tx.certificate.updateMany({ where: { memberId, status: "ISSUED" }, data: { recipientName: v } });
    await audit(tx, { actorId: actor.id, action: "certificate.name_change", entity: "member", entityId: memberId, before: { name: m.certificateName }, after: { name: v, certificates: r.count }, reason: why, ...meta });
  });
}

// ---- Issue screen (canvas 28) ----
export type SpeakerRow = { speaker_id: number; name: string; certificate: { certificateId: string; status: "ISSUED" | "REVOKED"; linkSentTo: string | null; linkSentAt: Date | null } | null; state: "issued" | "revoked" | "ready" };
export type IssueRow = {
  registration_id: number; student_name: string | null; email: string | null; minutes: number; seconds: number;
  result: "present" | "partial" | "absent" | "not_synced"; eligible: boolean;
  member_id: string | null; name_confirmed: boolean; certificate: { certificateId: string; status: "ISSUED" | "REVOKED" } | null;
  state: "issued" | "revoked" | "ready" | "no_member" | "no_name" | "under_40";
};

export async function issueRoster(actor: SessionAdmin, episodeId: number) {
  requireSuper(actor);
  const e = await db.osfEpisodes.findUnique({ where: { id: episodeId }, include: { attendance_syncs: true } });
  if (!e) throw new HttpError(404, "Event not found");
  const regs = await db.osfEpisodeRegistrations.findMany({
    where: { episode_id: episodeId },
    include: { students: true, episodes: { include: { attendance_syncs: true } }, attendance_overrides: true, zoom_registration_jobs: true, attendance_participants: { where: { duplicate_of: null } } },
    orderBy: { id: "asc" },
  });
  const emails = regs.map((r) => r.students?.email?.trim().toLowerCase()).filter((x): x is string => !!x);
  const members = await db.member.findMany({ where: { email: { in: emails, mode: "insensitive" }, status: { not: "DEACTIVATED" } } });
  const byEmail = new Map(members.map((m) => [m.email.toLowerCase(), m]));
  const certs = await db.certificate.findMany({ where: { episodeId, kind: "PARTICIPATION" } });
  const byMember = new Map(certs.map((c) => [c.memberId, c]));
  const rows: IssueRow[] = regs.map((r) => {
    const a = attendanceOf(r);
    const m = r.students?.email ? byEmail.get(r.students.email.trim().toLowerCase()) ?? null : null;
    const c = m ? byMember.get(m.id) ?? null : null;
    const eligible = earnsCertificate(a.seconds);
    const state: IssueRow["state"] = c ? (c.status === "REVOKED" ? "revoked" : "issued") : !eligible ? "under_40" : !m ? "no_member" : !m.certificateNameConfirmedAt ? "no_name" : "ready";
    return {
      registration_id: r.id, student_name: r.students?.full_name ?? null, email: r.students?.email ?? null, minutes: Math.round((a.seconds / 60) * 10) / 10, seconds: a.seconds,
      result: a.status, eligible, member_id: m?.id ?? null, name_confirmed: !!m?.certificateNameConfirmedAt,
      certificate: c ? { certificateId: c.certificateId, status: c.status } : null, state,
    };
  });
  const links = await db.osfEpisodeSpeakers.findMany({ where: { episode_id: episodeId }, include: { speakers: true }, orderBy: { sort: "asc" } });
  const sc = await db.certificate.findMany({ where: { episodeId, kind: "RECOGNITION" } });
  const speakers: SpeakerRow[] = links.map((l) => {
    const c = sc.find((x) => x.speakerId === l.speaker_id) ?? null;
    return { speaker_id: l.speaker_id, name: l.speakers.name, certificate: c ? { certificateId: c.certificateId, status: c.status, linkSentTo: c.linkSentTo, linkSentAt: c.linkSentAt } : null, state: c ? (c.status === "REVOKED" ? "revoked" : "issued") : "ready" };
  });
  const blocker = e.is_test ? "A test event cannot issue certificates." : e.episode_number == null ? "This event has no episode number." : !e.certificate_title ? "This event has no certificate title. Edit the event and add one." : null;
  return { event: { id: e.id, episode_number: e.episode_number, title: e.title, certificate_title: e.certificate_title, event_date: day(e.event_date), is_test: e.is_test, report_received: e.attendance_syncs?.report_complete === true }, blocker, rows, ready: rows.filter((r) => r.state === "ready").length, speakers, speakersReady: speakers.filter((x) => x.state === "ready").length };
}

/** Tells the student their certificate is ready (DC-209). Same guard as the speaker link: off the live site, or for a test event, only addresses on the test list. A failed send never undoes the certificate. */
async function emailCertificateIssued(m: { name: string; email: string }, c: { certificateId: string; recipientName: string; certificateTitle: string; sessionDate: Date }, isTest: boolean, deps: LinkDeps) {
  try {
    if (!zoomMayRegister(deps.flags ?? runtimeFlags(), { email: m.email, isTest })) return;
    const origin = (deps.origin ?? process.env.APP_ORIGIN ?? "").replace(/\/$/, "");
    emailAssets.logoUrl = origin.startsWith("https://") ? `${origin}/brand/dos-club-logo.png` : undefined;
    const mail = certificateIssued({ firstName: c.recipientName.split(" ")[0] ?? c.recipientName, episodeTitle: c.certificateTitle, sessionDate: sessionDateLong(c.sessionDate.toISOString().slice(0, 10)), certificateUrl: `${origin}/certificates`, verifyUrl: verifyUrl(c.certificateId) });
    await (deps.mail ?? sendEmail)({ to: { email: m.email, name: c.recipientName }, subject: mail.subject, text: mail.text, html: mail.html });
  } catch {
    // the certificate is issued; the student still finds it under Certificates
  }
}

/** Issues one certificate to every ready student. Safe to repeat: students who already have one are skipped. */
export async function issueCertificates(actor: SessionAdmin, episodeId: number, meta: Meta = {}, deps: LinkDeps = {}) {
  requireSuper(actor);
  const roster = await issueRoster(actor, episodeId);
  if (roster.blocker) throw new HttpError(409, roster.blocker);
  const ev = roster.event;
  let issued = 0;
  for (const r of roster.rows.filter((x) => x.state === "ready")) {
    const m = await db.member.findUniqueOrThrow({ where: { id: r.member_id! } });
    for (let attempt = 0; attempt < 5; attempt++) {
      try {
        await db.$transaction(async (tx) => {
          const c = await tx.certificate.create({
            data: { certificateId: newCertificateId(), memberId: m.id, episodeId, episodeNumber: ev.episode_number!, recipientName: m.certificateName!, certificateTitle: ev.certificate_title!, sessionDate: new Date(`${ev.event_date}T00:00:00Z`), seconds: Math.floor(r.seconds), issuedBy: actor.id },
          });
          await audit(tx, { actorId: actor.id, action: "certificate.issue", entity: "certificate", entityId: c.id, after: { episode: ev.episode_number, memberId: m.id }, ...meta });
          return c;
        }).then((c) => emailCertificateIssued(m, c, ev.is_test, deps));
        issued++;
        break;
      } catch (e) {
        const code = (e as { code?: string }).code;
        if (code !== "P2002") throw e;
        const exists = await db.certificate.findUnique({ where: { memberId_episodeId_kind: { memberId: m.id, episodeId, kind: "PARTICIPATION" } } });
        if (exists) break; // someone issued it meanwhile; a clash on the random ID retries with a new one
      }
    }
  }
  return { issued };
}

export async function revokeCertificate(actor: SessionAdmin, certificateId: string, reason: string, meta: Meta = {}) {
  requireSuper(actor);
  const why = parse(reasonSchema.safeParse(reason));
  await db.$transaction(async (tx) => {
    const c = await tx.certificate.findUnique({ where: { certificateId } });
    if (!c) throw new HttpError(404, "Certificate not found");
    if (c.status === "REVOKED") throw new HttpError(409, "This certificate is already revoked");
    await tx.certificate.update({ where: { id: c.id }, data: { status: "REVOKED", revokedAt: new Date(), revokedBy: actor.id, revokedReason: why } });
    await audit(tx, { actorId: actor.id, action: "certificate.revoke", entity: "certificate", entityId: c.id, before: { status: "ISSUED" }, after: { status: "REVOKED" }, reason: why, ...meta });
  });
}

/** For the Preview one button: the face of a certificate that has not been issued, with a clearly fake ID. */
export async function previewFace(actor: SessionAdmin, episodeId: number) {
  requireSuper(actor);
  const r = await issueRoster(actor, episodeId);
  if (r.blocker) throw new HttpError(409, r.blocker);
  const first = r.rows.find((x) => x.state === "ready");
  return { certificateId: "OSF-XXXX-XXXX-XXXX", recipientName: first?.student_name ?? "Sample Student Name", certificateTitle: r.event.certificate_title!, sessionDate: r.event.event_date };
}

// ---- the student's own certificates ----
export async function listMemberCertificates(memberId: string) {
  return db.certificate.findMany({ where: { memberId }, orderBy: { sessionDate: "desc" } });
}
/** Only the holder's own, issued certificate; anything else is "not found" so nothing is revealed. */
export async function getOwnCertificate(memberId: string, certificateId: string) {
  const c = await db.certificate.findFirst({ where: { memberId, certificateId, status: "ISSUED" } });
  if (!c) throw new HttpError(404, "Certificate not found");
  return c;
}

// ---- public verification (canvas 59) ----
export type Verification =
  | { state: "limited" | "not_found" }
  | { state: "valid" | "revoked"; kind: "PARTICIPATION" | "RECOGNITION"; certificateId: string; recipientName: string; certificateTitle: string; episodeNumber: number; sessionDate: string; sessionTitle: string | null; issuedAt: Date; speaker: string | null; speakerRole: string | null };

/** Shows who a certificate was issued to and for which session. Never minutes, a download or any other student's data. Rate limited per address. */
export type CertificateFound = Extract<Verification, { state: "valid" | "revoked" }>;
/** The read alone (no limiter): used by the JSON route, which has its own guard. */
export async function lookupCertificate(key: string): Promise<CertificateFound | null> {
  const c = await db.certificate.findUnique({ where: { certificateId: key.trim().toUpperCase() } });
  if (!c) return null;
  const e = await db.osfEpisodes.findUnique({ where: { id: c.episodeId }, select: { title: true, presenter_name: true, presenter_designation: true } });
  return {
    state: c.status === "ISSUED" ? "valid" : "revoked", kind: c.kind, certificateId: c.certificateId, recipientName: printedName(c.recipientName), certificateTitle: c.certificateTitle,
    episodeNumber: c.episodeNumber, sessionDate: day(c.sessionDate), sessionTitle: e?.title ?? null, issuedAt: c.issuedAt, speaker: c.kind === "PARTICIPATION" ? e?.presenter_name ?? null : null, speakerRole: c.kind === "PARTICIPATION" ? e?.presenter_designation ?? null : null, // on a speaker's own certificate the recipient is the speaker
  };
}
export async function verifyCertificate(id: string, ip: string, now = new Date()): Promise<Verification> {
  if (!(await hit(`verify:${ip}`, 30, 60_000, now))) return { state: "limited" };
  return (await lookupCertificate(id)) ?? { state: "not_found" };
}

/** Events that can issue certificates (past, real, numbered), newest first, with how many are issued. */
export async function certificateEvents(actor: SessionAdmin) {
  requireSuper(actor);
  const eps = await db.osfEpisodes.findMany({ where: { is_test: false, episode_number: { not: null } }, orderBy: [{ event_date: "desc" }, { id: "desc" }], select: { id: true, episode_number: true, title: true, event_date: true, certificate_title: true } });
  const counts = await db.certificate.groupBy({ by: ["episodeId", "status"], _count: { _all: true } });
  return eps.map((e) => ({
    id: e.id, episode_number: e.episode_number!, title: e.title, event_date: day(e.event_date), has_title: !!e.certificate_title,
    issued: counts.filter((c) => c.episodeId === e.id && c.status === "ISSUED").reduce((n, c) => n + c._count._all, 0),
    revoked: counts.filter((c) => c.episodeId === e.id && c.status === "REVOKED").reduce((n, c) => n + c._count._all, 0),
  }));
}

/** Recognition certificates (DC-053 I): one for each speaker linked to the event who has none yet. Safe to repeat. */
export async function issueSpeakerCertificates(actor: SessionAdmin, episodeId: number, meta: Meta = {}) {
  requireSuper(actor);
  const roster = await issueRoster(actor, episodeId);
  if (roster.blocker) throw new HttpError(409, roster.blocker);
  const ev = roster.event;
  let issued = 0;
  for (const sp of roster.speakers.filter((x) => x.state === "ready")) {
    for (let attempt = 0; attempt < 5; attempt++) {
      try {
        await db.$transaction(async (tx) => {
          const c = await tx.certificate.create({
            data: { certificateId: newCertificateId(), kind: "RECOGNITION", speakerId: sp.speaker_id, episodeId, episodeNumber: ev.episode_number!, recipientName: sp.name, certificateTitle: ev.certificate_title!, sessionDate: new Date(`${ev.event_date}T00:00:00Z`), seconds: 0, issuedBy: actor.id },
          });
          await audit(tx, { actorId: actor.id, action: "certificate.issue_recognition", entity: "certificate", entityId: c.id, after: { episode: ev.episode_number, speakerId: sp.speaker_id }, ...meta });
        });
        issued++;
        break;
      } catch (e) {
        if ((e as { code?: string }).code !== "P2002") throw e;
        if (await db.certificate.findUnique({ where: { speakerId_episodeId_kind: { speakerId: sp.speaker_id, episodeId, kind: "RECOGNITION" } } })) break;
      }
    }
  }
  return { issued };
}

/** Fixes a speaker's name on their issued certificate (the frozen text), with a reason. */
export async function renameSpeakerCertificate(actor: SessionAdmin, certificateId: string, name: string, reason: string, meta: Meta = {}) {
  requireSuper(actor);
  const v = parse(certificateNameSchema.safeParse(name));
  const why = parse(reasonSchema.safeParse(reason));
  await db.$transaction(async (tx) => {
    const c = await tx.certificate.findUnique({ where: { certificateId } });
    if (!c || c.kind !== "RECOGNITION") throw new HttpError(404, "Certificate not found");
    await tx.certificate.update({ where: { id: c.id }, data: { recipientName: v } });
    await audit(tx, { actorId: actor.id, action: "certificate.name_change", entity: "certificate", entityId: c.id, before: { name: c.recipientName }, after: { name: v }, reason: why, ...meta });
  });
}

/** A speaker's certificate for download by a Super Admin (speakers have no One account). */
export async function getSpeakerCertificate(actor: SessionAdmin, episodeId: number, certificateId: string) {
  requireSuper(actor);
  const c = await db.certificate.findFirst({ where: { certificateId, episodeId, kind: "RECOGNITION", status: "ISSUED" } });
  if (!c) throw new HttpError(404, "Certificate not found");
  return c;
}

// ---- the speaker's private link (owner, chat 2 Dec: the speaker gets the certificate by email as a link) ----
export type LinkDeps = { mail?: (m: EmailMessage) => Promise<SendResult>; origin?: string; flags?: RuntimeFlags };
const emailSchema = z.string({ error: "Enter the speaker's email address." }).trim().toLowerCase().email("Enter a valid email address.").max(200);

/** Emails the speaker a new private link (any earlier link stops working). Outside the live site, or for a test event, only addresses on the test list receive it. */
export async function emailSpeakerCertificateLink(actor: SessionAdmin, episodeId: number, certificateId: string, email: string, meta: Meta = {}, deps: LinkDeps = {}) {
  requireSuper(actor);
  const to = parse(emailSchema.safeParse(email));
  const c = await getSpeakerCertificate(actor, episodeId, certificateId);
  const ep = await db.osfEpisodes.findUnique({ where: { id: episodeId }, select: { is_test: true, title: true } });
  if (!zoomMayRegister(deps.flags ?? runtimeFlags(), { email: to, isTest: ep?.is_test === true })) throw new HttpError(409, "This address is not on the test list, so no email was sent (test event or not the live site).");
  const origin = (deps.origin ?? process.env.APP_ORIGIN ?? "").replace(/\/$/, "");
  if (!origin) throw new HttpError(500, "The site address is not set");
  const token = randomToken();
  emailAssets.logoUrl = origin.startsWith("https://") ? `${origin}/brand/dos-club-logo.png` : undefined;
  const day = c.sessionDate.toISOString().slice(0, 10);
  const mail = speakerCertificate({ firstName: c.recipientName.split(" ")[0] ?? c.recipientName, episodeTitle: c.certificateTitle, sessionDate: sessionDateLong(day), certificateUrl: `${origin}/speaker-certificate/${token}`, verifyUrl: verifyUrl(c.certificateId) });
  const res = await (deps.mail ?? sendEmail)({ to: { email: to, name: c.recipientName }, subject: mail.subject, text: mail.text, html: mail.html });
  if (!res.ok) throw new HttpError(502, "The email could not be sent. Please try again in a few minutes.");
  await db.$transaction(async (tx) => {
    await tx.certificate.update({ where: { id: c.id }, data: { linkTokenHash: sha256Hex(token), linkSentTo: to, linkSentAt: new Date() } });
    await audit(tx, { actorId: actor.id, action: "certificate.speaker_link_sent", entity: "certificate", entityId: c.id, after: { speakerId: c.speakerId }, ...meta });
  });
}

/** The certificate behind a private link, or null. Revoked certificates and unknown links give null; lookups are rate limited per address. */
export async function certificateForLink(token: string, ip: string, now = new Date()): Promise<{ state: "limited" } | { state: "none" } | { state: "ok"; cert: NonNullable<Awaited<ReturnType<typeof db.certificate.findFirst>>> }> {
  if (!(await hit(`spklink:${ip}`, 60, 60_000, now))) return { state: "limited" };
  if (!/^[A-Za-z0-9_-]{20,200}$/.test(token)) return { state: "none" };
  const cert = await db.certificate.findFirst({ where: { linkTokenHash: sha256Hex(token), kind: "RECOGNITION", status: "ISSUED" } });
  return cert ? { state: "ok", cert } : { state: "none" };
}
