import { describe, it, expect, beforeEach } from "vitest";
import { db } from "@/lib/db";
import { makeAdmin, resetData } from "../helpers";
import { claimCard, decideClaim, getReview, listReviews } from "@/server/renewal-review";
import { submitMastersClaim } from "@/server/renewal-claim";
import type { SessionAdmin } from "@/server/auth/session";

const asSession = (a: { id: string; email: string; name: string; role: SessionAdmin["role"] }): SessionAdmin => ({ id: a.id, email: a.email, name: a.name, role: a.role, totpEnabled: true, canExport: false });
let su: SessionAdmin, admin: SessionAdmin, a: string, b: string;
const jpg = { name: "id.jpg", mime: "image/jpeg", bytes: new Uint8Array([0xff, 0xd8, 0xff, 1, 2, 3]) };
const mk = (tag: string) => db.member.create({ data: { name: `Rev ${tag} Kumar`, email: `rev-${tag}@example.test`, emailKey: `rev-${tag}@example.test`, status: "ACTIVE", passOutYear: 2030 } });

beforeEach(async () => {
  await resetData();
  await db.mastersClaim.deleteMany(); // the counts below are of every claim; other files leave theirs behind
  await db.member.deleteMany({ where: { emailKey: { startsWith: "rev-" } } });
  su = asSession((await makeAdmin("SUPER_ADMIN")).admin);
  admin = asSession((await makeAdmin("ADMIN")).admin);
  a = (await mk("a")).id;
  b = (await mk("b")).id;
});

describe("renewal reviews (DC-196, board 100)", () => {
  it("REN-22 only Super Admin lists, opens and sees the ID card; the list filters by status and search and counts each", async () => {
    const ca = await submitMastersClaim(a, { degreeLevel: "Master's", file: jpg });
    await submitMastersClaim(b, { degreeLevel: "Another degree", file: jpg });
    for (const f of [() => listReviews(admin, {}), () => getReview(admin, ca.id), () => claimCard(admin, ca.id), () => decideClaim(admin, ca.id, { decision: "APPROVE" })]) await expect(f()).rejects.toMatchObject({ status: 403 });
    const l = await listReviews(su, {});
    expect(l.rows).toHaveLength(2);
    expect(l.counts).toEqual({ pending: 2, approved: 0, rejected: 0, all: 2 });
    expect(l.studyingPrice).toBe(1000);
    expect((await listReviews(su, { search: "rev-a@" })).rows.map((r) => r.id)).toEqual([ca.id]);
    expect((await listReviews(su, { status: "approved" })).rows).toHaveLength(0);
    expect(Buffer.from((await claimCard(su, ca.id))!.bytes)).toEqual(Buffer.from(jpg.bytes));
  });
  it("REN-23 approve and not approve are logged; not approved needs a reason; a decided claim cannot be decided again", async () => {
    const ca = await submitMastersClaim(a, { degreeLevel: "Master's", file: jpg });
    const cb = await submitMastersClaim(b, { degreeLevel: "Master's", file: jpg });
    await expect(decideClaim(su, cb.id, { decision: "NOT_APPROVE", reason: "  " })).rejects.toMatchObject({ status: 422 });
    expect((await db.mastersClaim.findUniqueOrThrow({ where: { id: cb.id } })).status).toBe("UNDER_REVIEW");
    expect(await decideClaim(su, ca.id, { decision: "APPROVE" })).toMatchObject({ status: "APPROVED" });
    expect(await decideClaim(su, cb.id, { decision: "NOT_APPROVE", reason: "The card is blurred" })).toMatchObject({ status: "NOT_APPROVED", reason: "The card is blurred" });
    await expect(decideClaim(su, ca.id, { decision: "NOT_APPROVE", reason: "x" })).rejects.toMatchObject({ status: 409 });
    await expect(decideClaim(su, "00000000-0000-4000-8000-000000000000", { decision: "APPROVE" })).rejects.toMatchObject({ status: 404 });
    const logs = await db.auditLog.findMany({ where: { entity: "MastersClaim" }, orderBy: { id: "asc" } });
    expect(logs.map((x) => x.action)).toEqual(["claim.approve", "claim.not_approve"]);
    expect(logs[1]).toMatchObject({ reason: "The card is blurred", actorId: su.id });
    expect((await db.mastersClaim.findUniqueOrThrow({ where: { id: ca.id } })).reviewedBy).toBe(su.id);
    expect((await listReviews(su, {})).counts).toEqual({ pending: 0, approved: 1, rejected: 1, all: 2 });
  });
});
