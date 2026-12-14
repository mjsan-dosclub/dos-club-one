import "server-only";
import { timingSafeEqual } from "node:crypto";
import { db } from "@/lib/db";
import { isCertificateId, LINKEDIN_ADD_HELP_URL, linkedinDetails } from "@/lib/certificate";
import { blindId } from "@/server/auth/crypto";
import { confirmCertificateName, getOwnCertificate, listMemberCertificates } from "@/server/certificates";
import { HttpError } from "@/server/http";
import { mobileEvents } from "@/server/mobile/events";

const origin = () => (process.env.APP_ORIGIN ?? "").replace(/\/$/, "");
export type FileKind = "pdf" | "png";
export const isFileKind = (v: unknown): v is FileKind => v === "pdf" || v === "png";
export const FILE_LINK_MS = 5 * 60 * 1000;

/** Board M11 (Certificates): the same certificates as the web page, plus sessions still waiting for Zoom's report (the board's third card). */
export async function mobileCertificates(memberId: string, now = Date.now()) {
  const [m, certs, events] = await Promise.all([
    db.member.findUnique({ where: { id: memberId }, select: { name: true, certificateNameConfirmedAt: true } }),
    listMemberCertificates(memberId),
    mobileEvents(memberId, now),
  ]);
  const waiting = events.filter((e) => e.certificate === "waiting");
  const titles = new Map((await db.osfEpisodes.findMany({ where: { id: { in: waiting.map((e) => e.id) } }, select: { id: true, certificate_title: true } })).map((e) => [e.id, e.certificate_title]));
  return {
    nameConfirmed: m?.certificateNameConfirmedAt != null,
    confirmNameUrl: `${origin()}/certificates`,
    suggestedName: m?.name ?? "",
    linkedinHelpUrl: LINKEDIN_ADD_HELP_URL,
    certificates: certs.map((c) => ({
      id: c.certificateId,
      title: c.certificateTitle,
      sessionDate: c.sessionDate.toISOString().slice(0, 10),
      issuedAt: c.issuedAt.toISOString(),
      status: c.status,
      recipientName: c.recipientName,
      linkedin: linkedinDetails(c),
    })),
    pending: waiting.map((e) => ({ episode: e.episode, title: titles.get(e.id) ?? e.title, date: e.date })),
  };
}

const sign = (id: string, kind: FileKind, exp: number) => blindId("certificate-file", id, kind, String(exp));

/** A link that opens one file of one issued certificate for 5 minutes. It carries no member id; the signature is the permission. */
export async function certificateFileLink(memberId: string, certificateId: string, kind: FileKind, now = Date.now()) {
  const c = await getOwnCertificate(memberId, certificateId); // 404 for someone else's, revoked or unknown
  const exp = now + FILE_LINK_MS;
  const q = new URLSearchParams({ id: c.certificateId, kind, exp: String(exp), sig: sign(c.certificateId, kind, exp) });
  return { url: `${origin()}/api/mobile/certificate-file?${q}` };
}

/** The issued certificate a good, unexpired link names; null for anything else. */
export async function certificateFileFor(q: URLSearchParams, now = Date.now()) {
  const id = q.get("id") ?? "", kind = q.get("kind"), exp = Number(q.get("exp")), sig = q.get("sig") ?? "";
  if (!isCertificateId(id) || !isFileKind(kind) || !Number.isFinite(exp) || exp < now) return null;
  const want = Buffer.from(sign(id, kind, exp)), got = Buffer.from(sig);
  if (want.length !== got.length || !timingSafeEqual(want, got)) return null;
  const c = await db.certificate.findFirst({ where: { certificateId: id, status: "ISSUED" } });
  return c ? Object.assign(c, { kind: c.kind, fileKind: kind }) : null;
}

/** The student confirms the name printed on their certificates, from the phone (DC-334). The web's own rule: once only, then a Super Admin changes it. */
export async function mobileConfirmName(memberId: string, body: unknown) {
  const name = body && typeof body === "object" ? (body as { name?: unknown }).name : undefined;
  if (typeof name !== "string") throw new HttpError(422, "Enter your name as it should appear on certificates.");
  await confirmCertificateName(memberId, name);
}
