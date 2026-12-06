import "server-only";
import { z } from "zod";
import { db } from "@/lib/db";
import { toCsv } from "@/lib/csv-export";
import { pageSchema } from "@/lib/validation/event";
import type { SessionAdmin } from "./auth/session";
import { HttpError } from "./http";

// The students of a chapter, for the Super Admin chapter page (DC-047). Read only: seats are managed by the college admin.
function requireSuperAdmin(a: SessionAdmin) {
  if (a.role !== "SUPER_ADMIN") throw new HttpError(403, "Only a Super Admin can see chapter students");
}

export type StudentStatus = "active" | "invited" | "bounced" | "removed";
export type ChapterStudent = { id: string; name: string; email: string; mobile: string | null; college: string | null; yearOfStudy: string | null; status: StudentStatus; registeredAt: string | null; createdAt: string; studentId: string | null };

export const studentsQuerySchema = pageSchema.extend({
  search: z.string().trim().max(150).optional(),
  status: z.enum(["active", "invited", "bounced", "removed"]).optional(),
  sort: z.enum(["name", "name_desc", "joined", "joined_desc", "status", "status_desc"]).optional(),
});

async function chapterOrThrow(id: string) {
  const c = await db.chapter.findFirst({ where: { id, deletedAt: null } });
  if (!c) throw new HttpError(404, "Chapter not found.");
  return c;
}

const ORDER: Record<StudentStatus, number> = { active: 0, invited: 1, bounced: 2, removed: 3 };

async function allStudents(chapterId: string, kind: "COLLEGE" | "COMMON") {
  const where = kind === "COMMON" ? { OR: [{ chapterId: null }, { chapterId }] } : { chapterId };
  const rows = await db.member.findMany({ where, include: { emailMessages: { where: { kind: "invite" }, orderBy: { createdAt: "desc" }, take: 1 } } });
  return rows.map((m): ChapterStudent => ({
    id: m.id, name: m.name, email: m.email, mobile: m.mobile, college: m.college, yearOfStudy: m.yearOfStudy,
    status: m.status === "ACTIVE" ? "active" : m.status === "DEACTIVATED" ? "removed" : m.emailMessages[0]?.status === "BOUNCED" ? "bounced" : "invited",
    registeredAt: m.registeredAt ? m.registeredAt.toISOString() : null, createdAt: m.createdAt.toISOString(), studentId: m.studentId,
  }));
}

function filtered(rows: ChapterStudent[], q: z.infer<typeof studentsQuerySchema>) {
  const s = (q.search ?? "").toLowerCase();
  const out = rows.filter((r) => (!s || `${r.name} ${r.email} ${r.college ?? ""} ${r.mobile ?? ""}`.toLowerCase().includes(s)) && (!q.status || r.status === q.status));
  const sorts: Record<string, (a: ChapterStudent, b: ChapterStudent) => number> = {
    name: (a, b) => a.name.toLowerCase().localeCompare(b.name.toLowerCase()), name_desc: (a, b) => b.name.toLowerCase().localeCompare(a.name.toLowerCase()),
    joined: (a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt), joined_desc: (a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt),
    status: (a, b) => ORDER[a.status] - ORDER[b.status], status_desc: (a, b) => ORDER[b.status] - ORDER[a.status],
  };
  return out.sort((a, b) => sorts[q.sort ?? "name"]!(a, b) || a.name.localeCompare(b.name));
}

export async function listChapterStudents(chapterId: string, rawQuery: unknown, actor: SessionAdmin) {
  requireSuperAdmin(actor);
  const q = studentsQuerySchema.parse(rawQuery);
  const c = await chapterOrThrow(chapterId);
  const all = await allStudents(c.id, c.kind);
  const counts = all.reduce<Record<string, number>>((a, r) => ({ ...a, [r.status]: (a[r.status] ?? 0) + 1 }), {});
  const rows = filtered(all, q);
  return { chapter: { id: c.id, name: c.name, kind: c.kind }, data: rows.slice((q.page - 1) * q.page_size, q.page * q.page_size), total: rows.length, page: q.page, page_size: q.page_size, counts };
}

export async function chapterStudentsCsv(chapterId: string, rawQuery: unknown, actor: SessionAdmin) {
  requireSuperAdmin(actor);
  const q = studentsQuerySchema.parse(rawQuery);
  const c = await chapterOrThrow(chapterId);
  const rows = filtered(await allStudents(c.id, c.kind), q);
  return toCsv(["Name", "Email", "Mobile", "College", "Year of study", "Status", "Registered (IST)"],
    rows.map((r) => [r.name, r.email, r.mobile, r.college, r.yearOfStudy, r.status, r.registeredAt ? new Date(r.registeredAt).toLocaleString("en-GB", { timeZone: "Asia/Kolkata", dateStyle: "medium", timeStyle: "short" }) : ""]));
}

/** A member's profile for the Super Admin (opened from a name in the chapter list). */
export async function getMemberProfile(id: string, actor: SessionAdmin) {
  requireSuperAdmin(actor);
  const m = await db.member.findUnique({ where: { id }, include: { chapter: true, identities: { select: { provider: true } }, emailMessages: { where: { kind: "invite" }, orderBy: { createdAt: "desc" }, take: 1 } } });
  if (!m) return null;
  return {
    id: m.id, name: m.name, email: m.email, mobile: m.mobile, college: m.college, yearOfStudy: m.yearOfStudy, whatsappOptIn: m.whatsappOptIn,
    status: (m.status === "ACTIVE" ? "active" : m.status === "DEACTIVATED" ? "removed" : m.emailMessages[0]?.status === "BOUNCED" ? "bounced" : "invited") as StudentStatus,
    chapter: m.chapter ? { id: m.chapter.id, name: m.chapter.name } : { id: "common", name: "DOS Club (common)" },
    providers: m.identities.map((i) => i.provider),
    registeredAt: m.registeredAt ? m.registeredAt.toISOString() : null, consentedAt: m.consentedAt ? m.consentedAt.toISOString() : null, activatedAt: m.activatedAt ? m.activatedAt.toISOString() : null,
    deactivatedAt: m.deactivatedAt ? m.deactivatedAt.toISOString() : null, createdAt: m.createdAt.toISOString(),
  };
}
