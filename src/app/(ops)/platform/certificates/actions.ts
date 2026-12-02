"use server";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { HttpError } from "@/server/http";
import { requirePageAdmin } from "@/server/page-auth";
import { changeCertificateName, emailSpeakerCertificateLink, issueCertificates, issueSpeakerCertificates, renameSpeakerCertificate, revokeCertificate } from "@/server/certificates";

export type CertState = { error?: string; ok?: string };

async function meta() {
  const h = await headers();
  return { ip: h.get("x-forwarded-for")?.split(",")[0]?.trim(), userAgent: h.get("user-agent") };
}
const run = async (path: string, fn: () => Promise<string>): Promise<CertState> => {
  try {
    const ok = await fn();
    revalidatePath(path);
    return { ok };
  } catch (e) {
    if (e instanceof HttpError) return { error: e.publicMessage };
    throw e;
  }
};

export async function issueAction(eventId: number, _p: CertState, _fd: FormData): Promise<CertState> {
  const me = await requirePageAdmin(["SUPER_ADMIN"]);
  return run(`/platform/certificates/${eventId}`, async () => {
    const r = await issueCertificates(me, eventId, await meta());
    return r.issued === 1 ? "1 certificate was issued." : `${r.issued} certificates were issued.`;
  });
}

export async function revokeAction(eventId: number, certificateId: string, _p: CertState, fd: FormData): Promise<CertState> {
  const me = await requirePageAdmin(["SUPER_ADMIN"]);
  return run(`/platform/certificates/${eventId}`, async () => {
    await revokeCertificate(me, certificateId, String(fd.get("reason") ?? ""), await meta());
    return "The certificate was revoked.";
  });
}

export async function renameAction(eventId: number, memberId: string, _p: CertState, fd: FormData): Promise<CertState> {
  const me = await requirePageAdmin(["SUPER_ADMIN"]);
  return run(`/platform/certificates/${eventId}`, async () => {
    await changeCertificateName(me, memberId, String(fd.get("name") ?? ""), String(fd.get("reason") ?? ""), await meta());
    return "The name was changed.";
  });
}

export async function issueSpeakersAction(eventId: number, _p: CertState, _fd: FormData): Promise<CertState> {
  const me = await requirePageAdmin(["SUPER_ADMIN"]);
  return run(`/platform/certificates/${eventId}`, async () => {
    const r = await issueSpeakerCertificates(me, eventId, await meta());
    return r.issued === 1 ? "1 recognition certificate was issued." : `${r.issued} recognition certificates were issued.`;
  });
}

export async function renameSpeakerAction(eventId: number, certificateId: string, _p: CertState, fd: FormData): Promise<CertState> {
  const me = await requirePageAdmin(["SUPER_ADMIN"]);
  return run(`/platform/certificates/${eventId}`, async () => {
    await renameSpeakerCertificate(me, certificateId, String(fd.get("name") ?? ""), String(fd.get("reason") ?? ""), await meta());
    return "The name was changed.";
  });
}

export async function emailLinkAction(eventId: number, certificateId: string, _p: CertState, fd: FormData): Promise<CertState> {
  const me = await requirePageAdmin(["SUPER_ADMIN"]);
  return run(`/platform/certificates/${eventId}`, async () => {
    await emailSpeakerCertificateLink(me, eventId, certificateId, String(fd.get("email") ?? ""), await meta());
    return "The link was emailed to the speaker.";
  });
}
