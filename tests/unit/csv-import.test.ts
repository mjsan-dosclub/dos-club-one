import { describe, it, expect } from "vitest";
import { checkCsvUpload, parseStudentCsv, MAX_CSV_BYTES } from "../../src/lib/csv";

const enc = (s: string) => new TextEncoder().encode(s);

describe("student CSV upload checks (CLAUDE.md §6: extension, MIME, magic bytes, size)", () => {
  it("CSV01 accepts a small .csv with a text type and text content", () => {
    expect(checkCsvUpload({ name: "students.csv", type: "text/csv", bytes: enc("name,email\nA,a@x.test\n") })).toEqual({ ok: true });
    expect(checkCsvUpload({ name: "STUDENTS.CSV", type: "text/plain", bytes: enc("name,email\n") }).ok).toBe(true);
    expect(checkCsvUpload({ name: "s.csv", type: "application/vnd.ms-excel", bytes: enc("name,email\n") }).ok).toBe(true); // what Windows sends for .csv
  });
  it("CSV02 refuses the wrong extension, the wrong type, binary content and oversized files", () => {
    expect(checkCsvUpload({ name: "students.xlsx", type: "text/csv", bytes: enc("name,email\n") }).ok).toBe(false);
    expect(checkCsvUpload({ name: "students.csv", type: "application/pdf", bytes: enc("name,email\n") }).ok).toBe(false);
    expect(checkCsvUpload({ name: "students.csv", type: "text/csv", bytes: new Uint8Array([0x50, 0x4b, 0x03, 0x04, 1, 2, 3]) }).ok).toBe(false); // zip / xlsx
    expect(checkCsvUpload({ name: "students.csv", type: "text/csv", bytes: enc("%PDF-1.7 name,email") }).ok).toBe(false);
    expect(checkCsvUpload({ name: "students.csv", type: "text/csv", bytes: new Uint8Array([110, 97, 0, 109, 101]) }).ok).toBe(false); // NUL byte
    expect(checkCsvUpload({ name: "students.csv", type: "text/csv", bytes: new Uint8Array(MAX_CSV_BYTES + 1).fill(97) }).ok).toBe(false);
    expect(checkCsvUpload({ name: "students.csv", type: "text/csv", bytes: new Uint8Array([0xff, 0xfe, 0xfa, 0x41]) }).ok).toBe(false); // not valid UTF-8
  });
});

describe("student CSV parser", () => {
  it("CSV03 reads name and email by header, in either order, with quotes, a BOM and blank lines", () => {
    const r = parseStudentCsv('﻿Email , Name\r\n"asha@x.test","Kumar, Asha"\n\nravi@x.test,Ravi\n');
    expect(r.errors).toEqual([]);
    expect(r.rows).toEqual([{ line: 2, name: "Kumar, Asha", email: "asha@x.test" }, { line: 4, name: "Ravi", email: "ravi@x.test" }]);
  });
  it("CSV04 a file without the name and email columns is refused as a whole", () => {
    expect(parseStudentCsv("a,b\n1,2").fileError).toMatch(/name.*email/i);
    expect(parseStudentCsv("").fileError).toBeTruthy();
    expect(parseStudentCsv("name,email").rows).toEqual([]); // header only
  });
  it("CSV05 bad rows are reported by line and the good rows still come through; repeats inside the file are flagged", () => {
    const r = parseStudentCsv("name,email\nOk One,one@x.test\nNo Email,\n,noname@x.test\nBad,not-an-email\nOk One Again,ONE@x.test\nToo,Many,Columns,Here\n");
    expect(r.rows.map((x) => x.email)).toEqual(["one@x.test"]);
    expect(r.errors.map((e) => e.line)).toEqual([3, 4, 5, 6, 7]);
    expect(r.errors.find((e) => e.line === 6)!.message).toMatch(/twice|repeat|already/i);
  });
  it("CSV06 more than 500 rows is refused", () => {
    const big = "name,email\n" + Array.from({ length: 501 }, (_, i) => `S${i} Name,s${i}@x.test`).join("\n");
    expect(parseStudentCsv(big).fileError).toMatch(/500/);
  });
});
