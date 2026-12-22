import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { GET as banner } from "@/app/api/hackathons/[id]/banner/route";
import { bulkImportHackathons, checkBulkHackathons, changeHackathon, createHackathon, hackathonOverview, listHackathons } from "@/server/hackathons";
import type { SessionAdmin } from "@/server/auth/session";
import { makeAdmin, resetData } from "../helpers";

const sess = (a: { id: string; email: string; name: string }, role: "SUPER_ADMIN" | "COLLEGE_ADMIN" = "SUPER_ADMIN"): SessionAdmin => ({ id: a.id, email: a.email, name: a.name, role, totpEnabled: true, canExport: false });
const form = (over: Record<string, unknown> = {}) => ({ title: "Hack One", organizer: "Org", officialUrl: "https://hack.example.test/one", format: "ONLINE", regStatus: "OPEN", startsOn: "2027-02-01", endsOn: "2027-02-03", prizeKind: "NOT_ANNOUNCED", rewards: [], ...over });
const csv = (rows: string[]) => ({ name: "e.csv", type: "text/csv", bytes: new TextEncoder().encode(["title,organizer,officialUrl,format,regStatus,startsOn,endsOn,city,country,prizeKind,currency,prizeValue", ...rows].join("\n")) });
let a: SessionAdmin;

beforeEach(async () => { await resetData(); await db.hackathonEvent.deleteMany(); a = sess((await makeAdmin("SUPER_ADMIN")).admin); });

describe("Hackathons admin (canvas 60 to 62, DC-095)", () => {
  it("HK-01 a manual event waits in the review queue, is invisible as approved, and approving publishes it", async () => {
    const { id } = await createHackathon(a, form({ rewards: [{ kind: "CASH", label: "First prize", details: "" }] }));
    expect((await listHackathons(a, { tab: "approved" })).total).toBe(0);
    expect((await listHackathons(a, { tab: "review" })).data.map((e) => e.title)).toEqual(["Hack One"]);
    await changeHackathon(a, id, "approve", form({ title: "Hack One (corrected)" }));
    const out = await listHackathons(a, { tab: "approved" });
    expect(out.data.map((e) => e.title)).toEqual(["Hack One (corrected)"]);
    expect(out.data[0]!.rewards).toEqual([]);
    expect(await db.hackathonEvent.findUniqueOrThrow({ where: { id } })).toMatchObject({ state: "APPROVED", approvedBy: a.id });
    expect(await db.auditLog.count({ where: { entityId: id, action: { in: ["hackathon.create", "hackathon.approve"] } } })).toBe(2);
  });
  it("HK-02 hide and send back to review; save corrections keeps the state", async () => {
    const { id } = await createHackathon(a, form());
    await changeHackathon(a, id, "approve", form());
    await changeHackathon(a, id, "hide", {});
    expect((await listHackathons(a, { tab: "hidden" })).total).toBe(1);
    await changeHackathon(a, id, "review", {});
    await changeHackathon(a, id, "save", form({ city: "Chennai" }));
    expect((await listHackathons(a, { tab: "review" })).data[0]).toMatchObject({ state: "NEEDS_REVIEW", city: "Chennai" });
  });
  it("HK-03 the form rules: https URL, dates in order, prize only when announced, one event per URL, Super Admin only", async () => {
    await expect(createHackathon(a, form({ officialUrl: "http://x.example.test" }))).rejects.toMatchObject({ status: 422 });
    await expect(createHackathon(a, form({ endsOn: "2027-01-01" }))).rejects.toMatchObject({ status: 422 });
    await expect(createHackathon(a, form({ prizeKind: "AMOUNT" }))).rejects.toMatchObject({ status: 422 });
    await expect(createHackathon(a, form({ prizeKind: "NONE", prizeValue: "100", currency: "USD" }))).rejects.toMatchObject({ status: 422 });
    await expect(createHackathon(a, form({ regDeadline: "2027-03-01" }))).rejects.toMatchObject({ status: 422 });
    await createHackathon(a, form({ prizeKind: "AMOUNT", prizeValue: "20000", currency: "usd" }));
    expect((await db.hackathonEvent.findFirstOrThrow()).currency).toBe("USD");
    await expect(createHackathon(a, form())).rejects.toMatchObject({ status: 409 });
    const c = sess((await makeAdmin("COLLEGE_ADMIN")).admin, "COLLEGE_ADMIN");
    await expect(createHackathon(c, form({ officialUrl: "https://other.example.test" }))).rejects.toMatchObject({ status: 403 });
    await expect(listHackathons(c, {})).rejects.toMatchObject({ status: 403 });
  });
  it("HK-04 bulk upload: good rows join the review queue, repeats are skipped, bad rows are listed, a bad file saves nothing", async () => {
    const r = await bulkImportHackathons(a, csv([
      "Alpha,Org,https://a.example.test,Online,Open,2027-03-01,2027-03-02,,,,,",
      "Beta,Org,https://b.example.test,In person,Upcoming,2027-04-01,2027-04-02,Pune,India,AMOUNT,INR,50000",
      "Alpha again,Org,https://a.example.test,Online,Open,2027-03-01,2027-03-02,,,,,",
      "Bad date,Org,https://c.example.test,Online,Open,not-a-date,2027-03-02,,,,,",
      "No https,Org,http://d.example.test,Online,Open,2027-03-01,2027-03-02,,,,,",
    ]));
    expect(r).toMatchObject({ created: 2, skipped: 1 });
    expect(r.errors.map((e) => e.row)).toEqual([5, 6]);
    expect((await listHackathons(a, { tab: "review", source: "BULK" })).total).toBe(2);
    expect((await db.hackathonEvent.findFirstOrThrow({ where: { title: "Beta" } })).prizeValue?.toString()).toBe("50000");
    expect((await bulkImportHackathons(a, { name: "e.exe", type: "text/csv", bytes: new TextEncoder().encode("x") })).fileError).toBeTruthy();
    expect((await bulkImportHackathons(a, { name: "e.csv", type: "text/csv", bytes: new TextEncoder().encode("title,organizer\nA,B") })).fileError).toMatch(/needs these columns/);
    expect(await db.hackathonEvent.count()).toBe(2);
  });
  it("HK-14 bulk check (canvas 80) reads every row and saves nothing; the import then reports every row (canvas 81)", async () => {
    const file = csv([
      "Alpha,Org,https://a.example.test,Online,Open,2027-03-01,2027-03-02,,,,,",
      "Virtual one,Org,https://v.example.test,Virtual,Open,2027-03-01,2027-03-02,,,,,",
      "Beta,Org,https://b.example.test,Hybrid,Upcoming,2027-04-01,2027-04-02,Pune,India,,,",
    ]);
    await createHackathon(a, form({ officialUrl: "https://b.example.test" }));
    const before = await db.hackathonEvent.count();
    const c = await checkBulkHackathons(a, file);
    expect(c.counts).toEqual({ read: 3, ready: 1, fix: 1, skip: 1 });
    expect(c.rows.map((r) => r.status)).toEqual(["ready", "fix", "skip"]);
    expect(c.rows[1]!.raw?.title).toBe("Virtual one"); // kept only so the row can be downloaded, fixed and uploaded again
    expect(c.rows[0]!.raw).toBeUndefined();
    expect(await db.hackathonEvent.count()).toBe(before); // nothing saved by the check
    const r = await bulkImportHackathons(a, file);
    expect(r).toMatchObject({ created: 1, skipped: 1 });
    expect(r.rows!.map((x) => x.status)).toEqual(["ready", "fix", "skip"]);
    expect(await db.hackathonEvent.count()).toBe(before + 1);
    await expect(checkBulkHackathons(sess((await makeAdmin("COLLEGE_ADMIN")).admin, "COLLEGE_ADMIN"), file)).rejects.toMatchObject({ status: 403 });
    const big = csv(Array.from({ length: 501 }, (_, i) => `H${i},Org,https://h${i}.example.test,Online,Open,2027-03-01,2027-03-02,,,,,`));
    expect((await checkBulkHackathons(a, big)).fileError).toMatch(/This file has 501 rows/);
  });
  it("HK-15 an uploaded banner (base64, the OSF way) is accepted, kept when saved again, and served by a banner route only once approved", async () => {
    const pic = "data:image/webp;base64,UklGRgAAAABXRUJQ";
    const { id } = await createHackathon(a, form({ bannerUrl: pic }));
    expect((await db.hackathonEvent.findUniqueOrThrow({ omit: { bannerUrl: false }, where: { id } })).bannerUrl).toBe(pic);
    await expect(createHackathon(a, form({ officialUrl: "https://svg.example.test", bannerUrl: "data:image/svg+xml;base64,AAAA" }))).rejects.toMatchObject({ status: 422 });
    const get = (i: string) => banner(new Request("http://localhost/x"), { params: Promise.resolve({ id: i }) });
    expect((await get(id)).status).toBe(404); // still in the review queue
    await changeHackathon(a, id, "approve", form({ bannerUrl: pic }));
    const ok = await get(id);
    expect([ok.status, ok.headers.get("content-type")]).toEqual([200, "image/webp"]);
  });
  it("HK-05 overview counts approved events only", async () => {
    const mk = async (over: Record<string, unknown>, state: "APPROVED" | "NEEDS_REVIEW" = "APPROVED") => { const { id } = await createHackathon(a, form({ officialUrl: `https://o${Math.random()}.example.test`, ...over })); if (state === "APPROVED") await changeHackathon(a, id, "approve", form({ officialUrl: (await db.hackathonEvent.findUniqueOrThrow({ where: { id } })).officialUrl, ...over })); };
    await mk({ startsOn: "2027-02-01", endsOn: "2027-02-02" });
    await mk({ regStatus: "ENDED", startsOn: "2026-01-01", endsOn: "2026-01-02" });
    await mk({ regStatus: "CLOSED", format: "IN_PERSON", city: "Pune", country: "India", startsOn: "2027-05-01", endsOn: "2027-05-02" });
    await mk({}, "NEEDS_REVIEW");
    const o = await hackathonOverview(a, new Date("2026-12-10T05:00:00Z"));
    expect(o).toMatchObject({ published: 3, upcoming: 2, registrationOpen: 1, closed: 1, ended: 1, review: 1 });
    expect(o.byLocation).toEqual([["Online", 2], ["Pune, India", 1]]);
  });
});
