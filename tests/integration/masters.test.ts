import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { POST as mastersPOST } from "@/app/api/masters/[type]/route";
import { DELETE as masterDELETE, PATCH as masterPATCH } from "@/app/api/masters/[type]/[id]/route";
import { POST as importPOST } from "@/app/api/masters/[type]/import/route";
import { GET as templateGET } from "@/app/api/masters/[type]/template/route";
import { masterOptions, masterOverview } from "@/server/masters";
import { evaluateRows } from "@/server/upload/students-upload";
import { bulkStudents, call, resetData, seedMasters, signedIn } from "../helpers";

function csvForm(name: string, text: string, dryRun: boolean) {
  const f = new FormData();
  f.set("file", new File([text], name, { type: "text/csv" }));
  f.set("dryRun", String(dryRun));
  return f;
}

describe("Master tables", () => {
  beforeEach(resetData);

  it("MST-01 'Computer Science' is rejected when 'computer science' exists (case-insensitive)", async () => {
    const { cookie } = await signedIn("ADMIN");
    expect((await call(mastersPOST, { body: { name: "computer science" }, cookie, params: { type: "departments" } })).status).toBe(201);
    const dup = await call(mastersPOST, { body: { name: "Computer Science" }, cookie, params: { type: "departments" } });
    expect(dup.status).toBe(409);
  });

  it("MST-02 deleting a department used by students is blocked and deactivation is offered", async () => {
    const m = await seedMasters();
    await bulkStudents(m, 3);
    const { cookie } = await signedIn("ADMIN");
    const r = await call(masterDELETE, { method: "DELETE", cookie, params: { type: "departments", id: m.cse.id } });
    expect(r.status).toBe(409);
    expect(r.json.canDeactivate).toBe(true);
    expect(r.json.inUse).toBe(3);
    expect(await db.department.count({ where: { id: m.cse.id } })).toBe(1);
    // unused one can be deleted
    expect((await call(masterDELETE, { method: "DELETE", cookie, params: { type: "departments", id: m.ece.id } })).status).toBe(200);
  });

  it("MST-11 the overview gives each master its total and how many are in use (board 82 cards)", async () => {
    const m = await seedMasters();
    await bulkStudents(m, 2);
    const o = await masterOverview();
    const dept = o.find((x) => x.type === "departments")!;
    expect(dept.total).toBe(await db.department.count());
    expect(dept.inUse).toBeGreaterThanOrEqual(1);
    expect(dept.inUse).toBeLessThanOrEqual(dept.total);
    expect(o.map((x) => x.type)).toEqual(["degrees", "departments", "statuses"]);
  });
  it("MST-13 there is no Institutions master: the overview lacks it and its API, import and template are refused (DC-140)", async () => {
    await seedMasters();
    expect((await masterOverview()).some((x) => (x.type as string) === "institutions")).toBe(false);
    const { cookie } = await signedIn("ADMIN");
    expect((await call(mastersPOST, { body: { name: "X" }, cookie, params: { type: "institutions" } })).status).toBeGreaterThanOrEqual(400);
    expect((await call(templateGET, { cookie, params: { type: "institutions" } })).status).toBe(404);
  });
  it("MST-03 a deactivated value is hidden from new-student options but kept for existing records", async () => {
    const m = await seedMasters();
    const { cookie } = await signedIn("ADMIN");
    expect((await call(masterPATCH, { method: "PATCH", body: { isActive: false }, cookie, params: { type: "departments", id: m.ece.id } })).status).toBe(200);
    const opts = await masterOptions();
    expect(opts.departments.map((d) => d.id)).not.toContain(m.ece.id);
    const forExisting = await masterOptions([m.ece.id]);
    expect(forExisting.departments.find((d) => d.id === m.ece.id)?.isActive).toBe(false);
  });

  it("MST-04 department alias 'CSE' auto-maps during upload", async () => {
    const m = await seedMasters();
    const { evals } = await evaluateRows(
      [{ rowNo: 2, raw: { full_name: "Arun Kumar", email: "arun@example.test", phone: "9000012345", degree: "B.E.", department: "cse", graduation_year: String(new Date().getUTCFullYear() + 1) } }],
      {},
      m.ch.id,
    );
    expect(evals[0]!.status).toBe("VALID");
    expect(evals[0]!.normalized!.departmentId).toBe(m.cse.id);
  });

  it("MST-05 extra spaces are collapsed and still detected as duplicates", async () => {
    const { cookie } = await signedIn("ADMIN");
    const r = await call(mastersPOST, { body: { name: "  Computer   Science " }, cookie, params: { type: "departments" } });
    expect(r.status).toBe(201);
    expect((await db.department.findUniqueOrThrow({ where: { id: r.json.id as string } })).name).toBe("Computer Science");
    expect((await call(mastersPOST, { body: { name: "computer science" }, cookie, params: { type: "departments" } })).status).toBe(409);
  });

  it("MST-06 the same alias can't belong to two departments", async () => {
    const { cookie } = await signedIn("ADMIN");
    expect((await call(mastersPOST, { body: { name: "Computer Science and Engineering", aliases: ["CS"] }, cookie, params: { type: "departments" } })).status).toBe(201);
    const r = await call(mastersPOST, { body: { name: "Computer Science (Hons)", aliases: ["cs"] }, cookie, params: { type: "departments" } });
    expect(r.status).toBe(409);
  });

  it("MST-07 master CSV import: 20 valid + 2 duplicates → preview flags 2, confirm imports 20", async () => {
    const { cookie } = await signedIn("ADMIN");
    await call(mastersPOST, { body: { name: "Existing Department", aliases: [] }, cookie, params: { type: "departments" } });
    const before = await db.department.count();
    const rows = Array.from({ length: 20 }, (_, i) => `Department ${String.fromCharCode(65 + i)},D${i},`);
    const csv = ["name,short_code,aliases", ...rows, "existing department,,", "Department A,,"].join("\n");
    const preview = await call(importPOST, { form: csvForm("dept.csv", csv, true), cookie, params: { type: "departments" } });
    expect(preview.status).toBe(200);
    expect(preview.json.summary).toMatchObject({ total: 22, valid: 20, duplicates: 2, errors: 0 });
    expect(await db.department.count()).toBe(before); // dry run wrote nothing
    const done = await call(importPOST, { form: csvForm("dept.csv", csv, false), cookie, params: { type: "departments" } });
    expect((done.json.summary as { imported: number }).imported).toBe(20);
    expect(await db.department.count()).toBe(before + 20);
  });

  it("MST-12 student statuses have no bulk import or template; the other masters do", async () => {
    const { cookie } = await signedIn("ADMIN");
    const csv = "name\nOn Hold";
    expect((await call(importPOST, { form: csvForm("s.csv", csv, true), cookie, params: { type: "statuses" } })).status).toBe(404);
    expect((await call(templateGET, { cookie, params: { type: "statuses" } })).status).toBe(404);
    for (const type of ["degrees", "departments"]) expect((await call(templateGET, { cookie, params: { type } })).status).toBe(200);
  });

  it("MST-08 master CSV with 1,001 rows is rejected", async () => {
    const { cookie } = await signedIn("ADMIN");
    const csv = ["name", ...Array.from({ length: 1001 }, (_, i) => `Department ${i}`)].join("\n");
    const r = await call(importPOST, { form: csvForm("departments.csv", csv, true), cookie, params: { type: "departments" } });
    expect(r.status).toBe(400);
    expect(String(r.json.error)).toMatch(/1,000/);
  });

  it("MST-10 Viewer can't create or edit masters", async () => {
    const m = await seedMasters();
    const { cookie } = await signedIn("VIEWER");
    expect((await call(mastersPOST, { body: { name: "X", aliases: [] }, cookie, params: { type: "departments" } })).status).toBe(403);
    expect((await call(masterPATCH, { method: "PATCH", body: { isActive: false }, cookie, params: { type: "departments", id: m.ece.id } })).status).toBe(403);
  });
});
