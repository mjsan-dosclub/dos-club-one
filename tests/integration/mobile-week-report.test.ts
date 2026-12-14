import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { createMemberSession } from "@/server/identity/session";
import { MOBILE_SESSION_MS } from "@/server/mobile/token";
import { ensureStudentForMember } from "@/server/member-student";
import { POST } from "@/app/api/mobile/internships/[assignmentId]/reports/route";
import { resetData } from "../helpers";

// Weekly report sent from the phone (DC-327): same rules as the website upload.
let degreeId = "", departmentId = "";
const bearer = async (id: string) => ({ authorization: `Bearer ${await createMemberSession(id, { ttlMs: MOBILE_SESSION_MS })}` });
const mk = (tag: string, mobile = "9000060001") =>
  db.member.create({ data: { name: `Mwr ${tag}`, email: `mwr-${tag}@example.test`, emailKey: `mwr-${tag}@example.test`, status: "ACTIVE", mobile, yearOfStudy: "2nd year", college: "Sample College", courseStartYear: 2025, passOutYear: 2029, degreeId, departmentId, registeredAt: new Date("2026-11-01T00:00:00Z") } });
const wipe = async () => {
  await db.internshipProgram.deleteMany({ where: { code: { startsWith: "MWR-" } } });
  await db.member.deleteMany({ where: { emailKey: { startsWith: "mwr-" } } });
};
const pdf = (name = "week1.pdf", body = "%PDF-1.4\nsample") => new File([body], name, { type: "application/pdf" });
const send = async (assignmentId: string, token: Record<string, string>, fields: Record<string, string | File>) => {
  const form = new FormData();
  for (const [k, v] of Object.entries(fields)) form.append(k, v);
  return POST(new Request("http://localhost/api/mobile/internships/x/reports", { method: "POST", headers: token, body: form }), { params: Promise.resolve({ assignmentId }) });
};
async function setup(tag: string, startDaysAgo = 15) {
  const m = await mk(tag);
  const studentId = await ensureStudentForMember(m.id);
  const p = await db.internshipProgram.create({ data: { code: `MWR-${tag}`, companyName: "Sample Company", mentorName: "Sample Mentor", title: "Data Analyst Intern", description: "d", country: "India", workMode: "REMOTE", seats: 5, durationValue: 12, durationUnit: "WEEKS", startDate: new Date(new Date(Date.now() - startDaysAgo * 86_400_000).toISOString().slice(0, 10)), status: "ONGOING" } });
  const a = await db.internshipAssignment.create({ data: { programId: p.id, studentId } });
  return { m, a, studentId, token: await bearer(m.id) };
}

beforeEach(async () => {
  await resetData();
  await wipe();
  degreeId = (await db.degree.upsert({ where: { nameKey: "b.e." }, create: { name: "B.E.", nameKey: "b.e.", level: "UG" }, update: { isActive: true } })).id;
  departmentId = (await db.department.upsert({ where: { nameKey: "computer science" }, create: { name: "Computer Science", nameKey: "computer science" }, update: { isActive: true } })).id;
});
afterAll(wipe);

describe("POST /api/mobile/internships/[id]/reports", () => {
  it("saves a report and answers the week and whether it was late", async () => {
    const { a, token } = await setup("a");
    const r = await send(a.id, token, { weekNo: "1", note: "Did the dashboard", file: pdf() });
    expect(r.status).toBe(201);
    expect(await r.json()).toMatchObject({ weekNo: 1 });
    const row = await db.weeklyReport.findUnique({ where: { assignmentId_weekNo: { assignmentId: a.id, weekNo: 1 } } });
    expect(row).toMatchObject({ status: "SUBMITTED", fileType: "pdf", note: "Did the dashboard" });
  });

  it("sends a report again after a revision request", async () => {
    const { a, token } = await setup("b");
    await db.weeklyReport.create({ data: { assignmentId: a.id, weekNo: 1, status: "NEEDS_REVISION", fileName: "w1.pdf", fileType: "pdf", sizeBytes: 5, data: Buffer.from("x"), reviewNote: "Add results" } });
    expect((await send(a.id, token, { weekNo: "1", file: pdf("w1b.pdf") })).status).toBe(201);
    expect((await db.weeklyReport.findFirst({ where: { assignmentId: a.id, weekNo: 1 } }))!.status).toBe("SUBMITTED");
  });

  it("refuses with a message: no file, wrong content, future week, accepted week, other week number", async () => {
    const { a, token } = await setup("c");
    const msg = async (fields: Record<string, string | File>) => {
      const r = await send(a.id, token, fields);
      return { s: r.status, e: (await r.json()).error as string };
    };
    expect(await msg({ weekNo: "1" })).toMatchObject({ s: 400, e: "Choose a file to upload" });
    expect((await msg({ weekNo: "1", file: pdf("w.pdf", "not a pdf") })).s).toBe(400);
    expect(await msg({ weekNo: "9", file: pdf() })).toMatchObject({ s: 400, e: "Week 9 hasn't started yet." });
    expect(await msg({ weekNo: "99", file: pdf() })).toMatchObject({ s: 400, e: "Choose a week between 1 and 12" });
    await db.weeklyReport.create({ data: { assignmentId: a.id, weekNo: 2, status: "ACCEPTED", fileName: "w2.pdf", fileType: "pdf", sizeBytes: 5, data: Buffer.from("x") } });
    expect(await msg({ weekNo: "2", file: pdf() })).toMatchObject({ s: 409, e: "Week 2's report was already accepted." });
  });

  it("refuses a ZIP renamed to .pdf and a file over 4 MB", async () => {
    const { a, token } = await setup("d");
    expect((await send(a.id, token, { weekNo: "1", file: new File([Buffer.from([0x50, 0x4b, 3, 4, 0, 0])], "w.pdf") })).status).toBe(400);
    const big = await send(a.id, token, { weekNo: "1", file: new File([Buffer.alloc(4 * 1024 * 1024 + 1, 65)], "big.txt") });
    expect(big.status).toBe(413);
    expect((await big.json()).error).toBe("Report must be 4 MB or smaller");
  });

  it("is closed to another student's internship and to a signed-out phone", async () => {
    const { a } = await setup("e");
    const other = await mk("f", "9000060002");
    expect((await send(a.id, await bearer(other.id), { weekNo: "1", file: pdf() })).status).toBe(404);
    expect((await send(a.id, {}, { weekNo: "1", file: pdf() })).status).toBe(401);
    expect((await send("not-an-id", await bearer(other.id), { weekNo: "1", file: pdf() })).status).toBe(404);
  });
});
