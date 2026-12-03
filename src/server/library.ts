import "server-only";
import Papa from "papaparse";
import * as XLSX from "xlsx";
import { db } from "@/lib/db";
import { LIBRARY_EXTENSIONS, LIBRARY_MAX_BYTES, LIBRARY_TYPES, LIBRARY_USES, libraryUploadSchema, type LibraryUseKey } from "@/lib/validation/library";
import type { SessionAdmin } from "./auth/session";
import { audit } from "./audit";
import { HttpError } from "./http";
import { normaliseEmail } from "./identity/resolve";
import { parseOrThrow } from "./validate";

// Member knowledge library (canvas 63, DC-096). Files are stored privately; only files with member consent may feed suggestions, and nothing is sent to a model in this part.
type Meta = { ip?: string | null; userAgent?: string | null };
const requireSuper = (a: SessionAdmin) => {
  if (a.role !== "SUPER_ADMIN") throw new HttpError(403, "Only a Super Admin can manage the library");
};
const MAX_TEXT = 200_000;
const MIME_OK: Record<string, string[]> = {
  xlsx: ["application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "application/octet-stream", "application/zip", ""],
  xls: ["application/vnd.ms-excel", "application/octet-stream", ""],
  csv: ["text/csv", "application/csv", "text/plain", "application/vnd.ms-excel", "text/x-csv", ""],
  txt: ["text/plain", ""],
  md: ["text/markdown", "text/x-markdown", "text/plain", "application/octet-stream", ""],
  json: ["application/json", "text/json", "text/plain", ""],
};

/** Extension, declared MIME and magic bytes must agree. Returns the extension. */
export function checkLibraryFile(name: string, mime: string, buf: Buffer): (typeof LIBRARY_EXTENSIONS)[number] {
  if (buf.length === 0) throw new HttpError(400, `${name} is empty`);
  if (buf.length > LIBRARY_MAX_BYTES) throw new HttpError(413, `${name} is larger than 4 MB`);
  const ext = name.toLowerCase().split(".").pop() as (typeof LIBRARY_EXTENSIONS)[number];
  if (!LIBRARY_EXTENSIONS.includes(ext)) throw new HttpError(400, `${name}: upload .xlsx, .xls, .csv, .txt, .md or .json`);
  if (!MIME_OK[ext]!.includes(mime)) throw new HttpError(400, `${name}: unexpected file type for .${ext}`);
  const zip = buf.length > 4 && buf[0] === 0x50 && buf[1] === 0x4b && buf[2] === 0x03 && buf[3] === 0x04;
  const ole = buf.length > 8 && buf[0] === 0xd0 && buf[1] === 0xcf && buf[2] === 0x11 && buf[3] === 0xe0;
  if (ext === "xlsx" ? !zip : ext === "xls" ? !ole : zip || ole || buf.subarray(0, 8192).includes(0) || (buf[0] === 0x4d && buf[1] === 0x5a)) {
    throw new HttpError(400, `${name}: the content does not match its extension`);
  }
  return ext;
}

function readText(name: string, ext: string, buf: Buffer): { text: string; csv: string | null } {
  if (ext === "xlsx" || ext === "xls") {
    let wb: XLSX.WorkBook;
    try {
      wb = XLSX.read(buf, { type: "buffer" });
    } catch {
      throw new HttpError(400, `${name} could not be read as a workbook`);
    }
    const sheets = wb.SheetNames.map((n) => XLSX.utils.sheet_to_csv(wb.Sheets[n]!));
    return { text: sheets.join("\n\n"), csv: sheets[0] ?? "" };
  }
  let text: string;
  try {
    text = new TextDecoder("utf-8", { fatal: true }).decode(buf);
  } catch {
    throw new HttpError(400, `${name} is not UTF-8 text`);
  }
  return { text, csv: ext === "csv" ? text : null };
}

/** Rows read, and how many distinct member emails in them match a member (templates and spreadsheets with an email column). */
async function linkRows(csv: string | null): Promise<{ rows: number | null; linked: number | null }> {
  if (csv === null) return { rows: null, linked: null };
  const parsed = Papa.parse<Record<string, string>>(csv.replace(/^﻿/, ""), { header: true, skipEmptyLines: "greedy", transformHeader: (h) => h.trim().toLowerCase().replace(/[\s-]+/g, "_") });
  const rows = parsed.data.length;
  const col = ["email", "member_email"].find((c) => parsed.meta.fields?.includes(c));
  if (!col) return { rows, linked: null };
  const keys = [...new Set(parsed.data.map((r) => normaliseEmail(r[col] ?? "")).filter((k) => k.includes("@")))];
  const linked = keys.length ? await db.member.count({ where: { emailKey: { in: keys } } }) : 0;
  return { rows, linked };
}

export async function addLibraryFiles(actor: SessionAdmin, raw: unknown, files: { name: string; type: string; buffer: Buffer }[], meta: Meta = {}) {
  requireSuper(actor);
  const v = parseOrThrow(libraryUploadSchema, raw);
  if (files.length === 0) throw new HttpError(400, "Choose at least one file.");
  if (files.length > 10) throw new HttpError(400, "Add up to 10 files at a time.");
  if (v.chapterId && !(await db.chapter.findFirst({ where: { id: v.chapterId, deletedAt: null }, select: { id: true } }))) throw new HttpError(422, "Choose a chapter from the list.");
  const prepared: ({ f: (typeof files)[number]; text: string } & Awaited<ReturnType<typeof linkRows>>)[] = [];
  for (const f of files) {
    const ext = checkLibraryFile(f.name, f.type, f.buffer);
    const { text, csv } = readText(f.name, ext, f.buffer);
    prepared.push({ f, text: text.slice(0, MAX_TEXT), ...(await linkRows(csv)) });
  }
  const ids = await db.$transaction(async (tx) => {
    const out: string[] = [];
    for (const p of prepared) {
      const row = await tx.libraryFile.create({
        data: { type: v.type, label: v.label ?? null, chapterId: v.chapterId ?? null, consent: v.consent, fileName: p.f.name.slice(0, 200), mime: p.f.type || "application/octet-stream", sizeBytes: p.f.buffer.length, extractedText: p.text, rows: p.rows, linked: p.linked, createdBy: actor.id, data: { create: { bytes: new Uint8Array(p.f.buffer) } } },
        select: { id: true },
      });
      await audit(tx, { actorId: actor.id, action: "library.add", entity: "library_file", entityId: row.id, after: { type: v.type, file: p.f.name, consent: v.consent }, ...meta });
      out.push(row.id);
    }
    return out;
  });
  return { added: ids.length };
}

export type LibraryRow = { id: string; type: string; typeLabel: string; label: string | null; chapter: string | null; consent: boolean; fileName: string; sizeBytes: number; rows: number | null; linked: number | null; createdAt: string };

export async function listLibraryFiles(actor: SessionAdmin): Promise<LibraryRow[]> {
  requireSuper(actor);
  const list = await db.libraryFile.findMany({ orderBy: { createdAt: "desc" }, take: 200, include: { chapter: { select: { name: true } } } });
  return list.map((f) => ({ id: f.id, type: f.type, typeLabel: LIBRARY_TYPES[f.type as keyof typeof LIBRARY_TYPES]?.label ?? f.type, label: f.label, chapter: f.chapter?.name ?? null, consent: f.consent, fileName: f.fileName, sizeBytes: f.sizeBytes, rows: f.rows, linked: f.linked, createdAt: f.createdAt.toISOString() }));
}

export async function libraryDownload(actor: SessionAdmin, id: string, meta: Meta = {}) {
  requireSuper(actor);
  const f = await db.libraryFile.findUnique({ where: { id }, include: { data: true } });
  if (!f?.data) throw new HttpError(404, "File not found");
  await audit(db, { actorId: actor.id, action: "library.download", entity: "library_file", entityId: id, ...meta });
  return { name: f.fileName, mime: f.mime, bytes: Buffer.from(f.data.bytes) };
}

export async function removeLibraryFile(actor: SessionAdmin, id: string, meta: Meta = {}) {
  requireSuper(actor);
  await db.$transaction(async (tx) => {
    const f = await tx.libraryFile.findUnique({ where: { id }, select: { id: true, fileName: true } });
    if (!f) throw new HttpError(404, "File not found");
    await tx.libraryFile.delete({ where: { id } });
    await audit(tx, { actorId: actor.id, action: "library.remove", entity: "library_file", entityId: id, before: { file: f.fileName }, ...meta });
  });
}

export async function libraryUses(actor: SessionAdmin): Promise<{ key: LibraryUseKey; label: string; hint: string; enabled: boolean }[]> {
  requireSuper(actor);
  const saved = new Map((await db.libraryUse.findMany()).map((u) => [u.key, u.enabled]));
  return LIBRARY_USES.map((u) => ({ key: u.key, label: u.label, hint: u.hint, enabled: saved.get(u.key) ?? u.on }));
}

export async function setLibraryUse(actor: SessionAdmin, key: string, enabled: boolean, meta: Meta = {}) {
  requireSuper(actor);
  if (!LIBRARY_USES.some((u) => u.key === key)) throw new HttpError(422, "Unknown use.");
  await db.$transaction(async (tx) => {
    await tx.libraryUse.upsert({ where: { key }, create: { key, enabled, updatedBy: actor.id }, update: { enabled, updatedBy: actor.id } });
    await audit(tx, { actorId: actor.id, action: "library.use", entity: "library_use", entityId: key, after: { enabled }, ...meta });
  });
}
