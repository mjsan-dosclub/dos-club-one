import "server-only";
import { db } from "@/lib/db";
import { checkCsvUpload, MAX_CSV_BYTES, parseStudentCsv } from "@/lib/csv";
import { normaliseEmail } from "@/server/identity/resolve";
import { HttpError } from "@/server/http";
import type { SessionAdmin } from "@/server/auth/session";
import { todayInIndia } from "@/lib/chapter";
import { sendEmail } from "@/server/email/send";
import { addStudent, listSeats, type SeatDeps } from "./seats";

// College student import (board 85, DC-022, DC-152): check the file and every row first, save nothing; then add only the Ready rows.

/** Resend free plan: 100 emails a day (DC-022). Past that the student is still added and the admin copies the invite link. */
export const DAILY_EMAIL_LIMIT = 100;
export const MSG_NO_SEAT = "No more Seats";
export const MSG_REGISTERED = "Already in a chapter. Cannot be added to another.";
export const MSG_EMAIL_BAD = "Email is not valid";

export type ImportRowStatus = "ready" | "fix" | "registered" | "noseat";
export type ImportRow = { line: number; name: string; email: string; status: ImportRowStatus; finding: string };
export type ImportFileError = { kind: "type" | "large" | "column" | "other"; title: string; hint: string };
export type ImportCounts = { read: number; ready: number; fix: number; registered: number; noseat: number };
export type ImportPreview = { fileName: string; chapterName: string; seats: number; used: number; free: number; rows: ImportRow[]; counts: ImportCounts; fileError?: ImportFileError };
export type ImportFile = { name: string; type: string; bytes: Uint8Array };

const countOf = (rows: ImportRow[]): ImportCounts => ({
  read: rows.length,
  ready: rows.filter((r) => r.status === "ready").length,
  fix: rows.filter((r) => r.status === "fix").length,
  registered: rows.filter((r) => r.status === "registered").length,
  noseat: rows.filter((r) => r.status === "noseat").length,
});

function fileProblem(f: ImportFile): ImportFileError | undefined {
  const c = checkCsvUpload(f);
  if (c.ok) return undefined;
  if (c.kind === "type") return { kind: "type", title: "Please choose a .csv file", hint: "Save your sheet as CSV (UTF-8) first." };
  if (c.kind === "large") return { kind: "large", title: `This file is over ${MAX_CSV_BYTES / 1024} KB`, hint: "Split it and upload in parts." };
  return { kind: "other", title: c.error, hint: "Save your sheet as CSV (UTF-8) and choose it again." };
}

/** Reads the file and checks every row against this chapter. Nothing is saved. Ready rows beyond the free seats become "No free seat". */
export async function previewImport(actor: SessionAdmin, file: ImportFile): Promise<ImportPreview> {
  const { summary } = await listSeats(actor);
  const free = ["grace", "expired", "suspended"].includes(summary.status.kind) ? 0 : Math.max(0, summary.seats - summary.used);
  const base = { fileName: file.name, chapterName: summary.chapterName, seats: summary.seats, used: summary.used, free };
  const empty = { rows: [], counts: countOf([]) };
  const bad = fileProblem(file);
  if (bad) return { ...base, ...empty, fileError: bad };
  const parsed = parseStudentCsv(new TextDecoder().decode(file.bytes));
  if (parsed.fileError) {
    return { ...base, ...empty, fileError: parsed.missing ? { kind: "column", title: `Column ${parsed.missing} is missing`, hint: "The header row must be name,email. Download the template to see it." } : { kind: "other", title: parsed.fileError, hint: "The header row must be name,email. Download the template to see it." } };
  }
  const keys = parsed.rows.map((r) => normaliseEmail(r.email));
  const taken = new Set((await db.member.findMany({ where: { emailKey: { in: keys }, status: { not: "DEACTIVATED" } }, select: { emailKey: true } })).map((m) => m.emailKey));
  let left = free;
  const rows: ImportRow[] = [
    ...parsed.errors.map((e): ImportRow => ({ line: e.line, name: e.name ?? "", email: e.email ?? "", status: "fix", finding: /valid email/i.test(e.message) ? MSG_EMAIL_BAD : e.message })),
    ...parsed.rows.map((r): ImportRow => {
      if (taken.has(normaliseEmail(r.email))) return { line: r.line, name: r.name, email: r.email, status: "registered", finding: MSG_REGISTERED };
      if (left <= 0) return { line: r.line, name: r.name, email: r.email, status: "noseat", finding: MSG_NO_SEAT };
      left--;
      return { line: r.line, name: r.name, email: r.email, status: "ready", finding: "Invite email will be sent" };
    }),
  ].sort((a, b) => a.line - b.line);
  return { ...base, rows, counts: countOf(rows) };
}

/** Invite emails already sent today. "Today" is the India day (DC-156: the whole application follows IST only). */
export const emailsSentToday = (now: Date) => db.emailMessage.count({ where: { createdAt: { gte: new Date(`${todayInIndia(now)}T00:00:00+05:30`) } } });

export type ImportOutcome = ImportRow & { added: boolean; emailSent: boolean };
export type ImportRun = { preview: ImportPreview; rows: ImportOutcome[]; added: number; emailsSent: number; copyLink: number; limitReached: boolean; emailProblem?: string; notImported: { fix: number; registered: number; noseat: number } };

/** Adds the Ready rows one by one, exactly like "Add student". The 101st email of the day is not sent: the student is still added and the admin copies the link. */
export async function runImport(actor: SessionAdmin, file: ImportFile, meta: { ip?: string; userAgent?: string | null }, deps: SeatDeps = {}): Promise<ImportRun> {
  const preview = await previewImport(actor, file);
  const now = deps.now ?? new Date();
  let budget = Math.max(0, DAILY_EMAIL_LIMIT - (await emailsSentToday(now)));
  const send = deps.mail ?? sendEmail;
  let limitReached = false;
  const mail: NonNullable<SeatDeps["mail"]> = async (m) => {
    if (budget <= 0) {
      limitReached = true;
      return { ok: false, reason: "rate_limited" };
    }
    const r = await send(m);
    if (r.ok) budget--;
    else if (r.reason === "rate_limited") limitReached = true;
    return r;
  };
  let emailProblem: string | undefined;
  const rows: ImportOutcome[] = [];
  for (const r of preview.rows) {
    if (r.status !== "ready") {
      rows.push({ ...r, added: false, emailSent: false });
      continue;
    }
    try {
      const a = await addStudent(actor, { name: r.name, email: r.email }, meta, { ...deps, mail });
      if (!a.emailSent) emailProblem ??= a.emailProblem;
      rows.push({ ...r, added: true, emailSent: a.emailSent, finding: a.emailSent ? "Added. Invite email sent." : "Added. Copy the invite link." });
    } catch (e) {
      if (!(e instanceof HttpError)) throw e; // a row that changed since the check (taken by someone else, last seat gone) is left out, the rest go on
      const status: ImportRowStatus = /already registered/i.test(e.publicMessage) ? "registered" : /free seat|has ended|suspended/i.test(e.publicMessage) ? "noseat" : "fix";
      rows.push({ ...r, status, finding: status === "registered" ? MSG_REGISTERED : status === "noseat" ? MSG_NO_SEAT : e.publicMessage, added: false, emailSent: false });
    }
  }
  const added = rows.filter((r) => r.added).length;
  const emailsSent = rows.filter((r) => r.emailSent).length;
  const left = rows.filter((r) => !r.added);
  return {
    preview, rows, added, emailsSent, copyLink: added - emailsSent, limitReached, emailProblem,
    notImported: { fix: left.filter((r) => r.status === "fix").length, registered: left.filter((r) => r.status === "registered").length, noseat: left.filter((r) => r.status === "noseat").length },
  };
}
