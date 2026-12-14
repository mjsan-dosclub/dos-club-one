import "server-only";
import { timingSafeEqual } from "node:crypto";
import { db } from "@/lib/db";
import { isPassportId, passportCheckUrl } from "@/lib/passport";
import { blindId } from "@/server/auth/crypto";
import { HttpError } from "@/server/http";
import { getPassport, lookupPassport } from "@/server/passport";
import { buildPassportPdf } from "@/server/passport-pdf";

const origin = () => (process.env.APP_ORIGIN ?? "").replace(/\/$/, "");
export const PASSPORT_LINK_MS = 5 * 60 * 1000;

/**
 * Board M25 (Passport): the same view as the web page (getPassport). A Passport that is not active gives only the status and the renew address:
 * the board shows "Your Passport is paused" and nothing else (DC-296).
 */
export async function mobilePassport(memberId: string, now = new Date()) {
  const p = await getPassport(memberId, now);
  const renewUrl = `${origin()}/renew`;
  if (p.status !== "active") return { status: p.status, renewUrl };
  return {
    status: p.status,
    passportId: p.passportId,
    statusUrl: passportCheckUrl(p.passportId),
    renewUrl,
    header: { name: p.header.name, college: p.header.college, degree: p.header.degree, department: p.header.department, year: p.header.year, memberSince: p.header.memberSince },
    counters: p.counters,
    sessions: p.sessions.map((s) => ({ id: s.id, title: s.title, date: s.date.slice(0, 10), certificateId: s.certificateId })),
    skills: p.skills.map((k) => ({ code: k.code, name: k.name, label: k.label, source: k.source })),
    certificates: p.certificates,
    hackathons: p.hackathons.map((h) => ({ id: h.id, title: h.title, role: h.role, date: h.date })),
    missing: p.checklist.filter((s) => !s.done).map((s) => s.label),
    canDownload: p.canDownload,
  };
}

const sign = (passportId: string, exp: number) => blindId("passport-file", passportId, String(exp));

/** A link that opens the member's own Passport PDF for 5 minutes. It names the Passport ID (never the member); the signature is the permission. */
export async function passportFileLink(memberId: string, now = Date.now()) {
  const p = await getPassport(memberId, new Date(now));
  if (!p.canDownload) throw new HttpError(409, "Finish the required sections before downloading your passport.");
  const exp = now + PASSPORT_LINK_MS;
  return { url: `${origin()}/api/mobile/passport-file?${new URLSearchParams({ id: p.passportId, exp: String(exp), sig: sign(p.passportId, exp) })}` };
}

/** The member a good, unexpired link names; null for anything else. */
export async function passportFileFor(q: URLSearchParams, now = Date.now()) {
  const id = q.get("id") ?? "", exp = Number(q.get("exp")), sig = q.get("sig") ?? "";
  if (!isPassportId(id) || !Number.isFinite(exp) || exp < now) return null;
  const want = Buffer.from(sign(id, exp)), got = Buffer.from(sig);
  if (want.length !== got.length || !timingSafeEqual(want, got)) return null;
  return db.passportCard.findUnique({ where: { passportId: id }, select: { memberId: true } });
}

export const passportPdf = (r: { memberId: string }) => buildPassportPdf(r.memberId);

/** What anyone who scans the QR code on the member's PDF sees (the web's Passport check, board 88): only the status, the ID and the issue date, read live. Own passport only (DC-335). */
export async function mobilePassportStatus(memberId: string, now = new Date()) {
  const p = await getPassport(memberId, now);
  const found = await lookupPassport(p.passportId, now);
  if (!found) throw new HttpError(404, "We could not find this passport.");
  return found;
}
