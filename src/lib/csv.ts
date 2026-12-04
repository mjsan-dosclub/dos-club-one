import { addStudentSchema } from "@/lib/validation/seat";
import { normaliseEmail } from "@/server/identity/resolve";

export const MAX_CSV_BYTES = 200 * 1024;
export const MAX_CSV_ROWS = 500;

const OK_TYPES = new Set(["text/csv", "text/plain", "application/vnd.ms-excel", "application/csv", ""]);
const SIGNATURES: [string, number[]][] = [["zip/xlsx", [0x50, 0x4b, 0x03, 0x04]], ["pdf", [0x25, 0x50, 0x44, 0x46]], ["exe", [0x4d, 0x5a]], ["elf", [0x7f, 0x45, 0x4c, 0x46]], ["png", [0x89, 0x50, 0x4e, 0x47]], ["gif", [0x47, 0x49, 0x46, 0x38]], ["jpeg", [0xff, 0xd8, 0xff]]];

/** Extension, declared type, size and the first bytes: a CSV is plain UTF-8 text, never a binary file renamed .csv. */
export function checkCsvUpload(f: { name: string; type: string; bytes: Uint8Array }): { ok: true } | { ok: false; error: string; kind?: "type" | "large" } {
  if (!/\.csv$/i.test(f.name)) return { ok: false, error: "Upload a .csv file.", kind: "type" };
  if (!OK_TYPES.has(f.type.toLowerCase())) return { ok: false, error: "That file type is not accepted. Upload a .csv file.", kind: "type" };
  if (f.bytes.length === 0) return { ok: false, error: "The file is empty." };
  if (f.bytes.length > MAX_CSV_BYTES) return { ok: false, error: "The file is too large (200 KB at most).", kind: "large" };
  for (const [, sig] of SIGNATURES) if (sig.every((b, i) => f.bytes[i] === b)) return { ok: false, error: "That file is not a text CSV." };
  if (f.bytes.includes(0)) return { ok: false, error: "That file is not a text CSV." };
  try {
    new TextDecoder("utf-8", { fatal: true }).decode(f.bytes);
  } catch {
    return { ok: false, error: "The file must be saved as UTF-8 text." };
  }
  return { ok: true };
}

export type CsvRow = { line: number; name: string; email: string };
export type CsvParse = { rows: CsvRow[]; errors: { line: number; message: string; name?: string; email?: string }[]; fileError?: string; missing?: "name" | "email" };

/** Small RFC 4180 reader: commas, double quotes (with "" escapes) and line breaks inside quotes. Returns records with their first line number. */
function records(text: string): { line: number; cells: string[] }[] {
  const out: { line: number; cells: string[] }[] = [];
  let cells: string[] = [];
  let cur = "";
  let q = false;
  let line = 1;
  let start = 1;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]!;
    if (q) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          cur += '"';
          i++;
        } else q = false;
      } else {
        cur += ch;
        if (ch === "\n") line++;
      }
    } else if (ch === '"' && cur === "") q = true;
    else if (ch === ",") {
      cells.push(cur);
      cur = "";
    }
    else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      cells.push(cur);
      out.push({ line: start, cells });
      cells = [];
      cur = "";
      line++;
      start = line;
    } else cur += ch;
  }
  if (cur !== "" || cells.length) {
    cells.push(cur);
    out.push({ line: start, cells });
  }
  return out.filter((r) => r.cells.some((c) => c.trim() !== ""));
}

export function parseStudentCsv(raw: string): CsvParse {
  const text = raw.replace(/^﻿/, "");
  const recs = records(text);
  if (recs.length === 0) return { rows: [], errors: [], fileError: "The file is empty." };
  const header = recs[0]!.cells.map((c) => c.trim().toLowerCase());
  const ni = header.indexOf("name");
  const ei = header.indexOf("email");
  if (ni < 0 || ei < 0) return { rows: [], errors: [], fileError: "The first row must have the columns name and email.", missing: ni < 0 ? "name" : "email" };
  if (recs.length - 1 > MAX_CSV_ROWS) return { rows: [], errors: [], fileError: `At most ${MAX_CSV_ROWS} students per file.` };
  const rows: CsvRow[] = [];
  const errors: CsvParse["errors"] = [];
  const seen = new Set<string>();
  for (const r of recs.slice(1)) {
    if (r.cells.length !== header.length) {
      errors.push({ line: r.line, message: `Expected ${header.length} columns, found ${r.cells.length}.` });
      continue;
    }
    const p = addStudentSchema.safeParse({ name: r.cells[ni], email: r.cells[ei] });
    if (!p.success) {
      errors.push({ line: r.line, message: p.error.issues[0]?.message ?? "Invalid row.", name: r.cells[ni]?.trim(), email: r.cells[ei]?.trim() });
      continue;
    }
    const key = normaliseEmail(p.data.email);
    if (seen.has(key)) {
      errors.push({ line: r.line, message: "This email appears twice in the file.", name: p.data.name, email: p.data.email });
      continue;
    }
    seen.add(key);
    rows.push({ line: r.line, name: p.data.name, email: p.data.email });
  }
  return { rows, errors };
}
