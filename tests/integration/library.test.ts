import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { addLibraryFiles, checkLibraryFile, libraryDownload, libraryUses, listLibraryFiles, removeLibraryFile, setLibraryUse } from "@/server/library";
import type { SessionAdmin } from "@/server/auth/session";
import { makeAdmin, resetData } from "../helpers";

const sess = (a: { id: string; email: string; name: string }, role: "SUPER_ADMIN" | "COLLEGE_ADMIN" = "SUPER_ADMIN"): SessionAdmin => ({ id: a.id, email: a.email, name: a.name, role, totpEnabled: true, canExport: false });
const file = (name: string, text: string, type = "text/csv") => ({ name, type, buffer: Buffer.from(text) });
let a: SessionAdmin;

beforeEach(async () => {
  await resetData();
  await db.libraryFile.deleteMany();
  await db.libraryUse.deleteMany();
  a = sess((await makeAdmin("SUPER_ADMIN")).admin);
});

describe("Member library (canvas 63, DC-096)", () => {
  it("LIB-01 a CSV is stored with its rows, matched members, consent and an audit row; the original downloads intact", async () => {
    await db.member.create({ data: { name: "Lib One", email: "lib.one@example.test", emailKey: "lib.one@example.test", status: "ACTIVE" } });
    const text = "email,skill,level\nlib.one@example.test,Python,3\nLIB.one@example.test,SQL,2\nnobody@example.test,Go,1\n";
    await addLibraryFiles(a, { type: "SKILLS", label: "Batch", consent: "on" }, [file("skills.csv", text)]);
    const [row] = await listLibraryFiles(a);
    expect(row).toMatchObject({ type: "SKILLS", label: "Batch", consent: true, rows: 3, linked: 1, fileName: "skills.csv" });
    expect((await libraryDownload(a, row!.id)).bytes.toString()).toBe(text);
    expect(await db.auditLog.count({ where: { action: { in: ["library.add", "library.download"] } } })).toBe(2);
  });
  it("LIB-02 without the consent tick a file is stored as not used", async () => {
    await addLibraryFiles(a, { type: "CLUB_KNOWLEDGE" }, [file("faq.txt", "How to join", "text/plain")]);
    expect((await listLibraryFiles(a))[0]).toMatchObject({ consent: false, rows: null, linked: null });
  });
  it("LIB-03 extension, MIME and content must agree", () => {
    expect(() => checkLibraryFile("a.exe", "application/octet-stream", Buffer.from("x"))).toThrow(/upload/);
    expect(() => checkLibraryFile("a.csv", "image/png", Buffer.from("x"))).toThrow(/unexpected file type/);
    expect(() => checkLibraryFile("a.csv", "text/csv", Buffer.from([0x50, 0x4b, 0x03, 0x04, 1]))).toThrow(/does not match/);
    expect(() => checkLibraryFile("a.xlsx", "", Buffer.from("not a zip"))).toThrow(/does not match/);
    expect(() => checkLibraryFile("a.txt", "text/plain", Buffer.alloc(4 * 1024 * 1024 + 1, 97))).toThrow(/4 MB/);
    expect(() => checkLibraryFile("a.txt", "text/plain", Buffer.alloc(0))).toThrow(/empty/);
  });
  it("LIB-04 only a Super Admin; a bad type or chapter is refused", async () => {
    const c = sess((await makeAdmin("COLLEGE_ADMIN")).admin, "COLLEGE_ADMIN");
    await expect(addLibraryFiles(c, { type: "SKILLS" }, [file("a.csv", "email\n")])).rejects.toMatchObject({ status: 403 });
    await expect(addLibraryFiles(a, { type: "NOPE" }, [file("a.csv", "email\n")])).rejects.toMatchObject({ status: 422 });
    await expect(addLibraryFiles(a, { type: "SKILLS", chapterId: "7b1b3f55-1111-4111-8111-111111111111" }, [file("a.csv", "email\n")])).rejects.toMatchObject({ status: 422 });
    await expect(addLibraryFiles(a, { type: "SKILLS" }, [])).rejects.toMatchObject({ status: 400 });
  });
  it("LIB-05 uses start at the launch defaults and a switch sticks", async () => {
    const on = (u: { key: string; enabled: boolean }[]) => u.filter((x) => x.enabled).map((x) => x.key);
    expect(on(await libraryUses(a))).toEqual(["MATCH_FINDER", "SKILL_SUGGESTIONS", "HACKATHON_RECOMMENDATIONS", "CAREER_ROADMAP"]);
    await setLibraryUse(a, "ASK_LIBRARY", true);
    await setLibraryUse(a, "MATCH_FINDER", false);
    expect(on(await libraryUses(a))).toEqual(["SKILL_SUGGESTIONS", "HACKATHON_RECOMMENDATIONS", "CAREER_ROADMAP", "ASK_LIBRARY"]);
    await expect(setLibraryUse(a, "BOGUS", true)).rejects.toMatchObject({ status: 422 });
  });
  it("LIB-06 removing a file deletes its bytes too", async () => {
    await addLibraryFiles(a, { type: "CLUB_KNOWLEDGE" }, [file("faq.md", "# FAQ", "text/markdown")]);
    const [row] = await listLibraryFiles(a);
    await removeLibraryFile(a, row!.id);
    expect(await db.libraryFile.count()).toBe(0);
    expect(await db.libraryFileData.count()).toBe(0);
  });
});
