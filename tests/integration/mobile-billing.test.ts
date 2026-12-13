import { describe, it, expect, beforeEach } from "vitest";
import { db } from "@/lib/db";
import { resetData } from "../helpers";
import { createMemberSession } from "@/server/identity/session";
import { MOBILE_SESSION_MS } from "@/server/mobile/token";
import { mobileBilling, receiptFileLink, receiptFileFor } from "@/server/mobile/billing";
import { mobileHome } from "@/server/mobile/home";
import { GET as billingGET } from "@/app/api/mobile/billing/route";
import { POST as linkPOST } from "@/app/api/mobile/billing/[id]/receipt-link/route";
import { GET as fileGET } from "@/app/api/mobile/receipt-file/route";

// Board M29 (Billing), DC-295. Same numbers as the web page: the phone reads billingView.
const NOW = new Date("2027-12-01T06:00:00Z");
let own: string, other: string, college: string;
const mk = (tag: string, chapterId?: string) => db.member.create({ data: { name: `Bill ${tag}`, email: `mbl-${tag}@example.test`, emailKey: `mbl-${tag}@example.test`, status: "ACTIVE", activatedAt: new Date("2026-12-15T06:00:00Z"), passOutYear: 2030, ...(chapterId ? { chapterId } : {}) } });
const pay = (memberId: string, status: "PAID" | "CONFIRMING" | "NOT_PAID" | "CANCELLED") => db.membershipRenewal.create({ data: { memberId, termStart: new Date("2027-12-15"), termEnd: new Date("2028-12-13"), tier: "STUDYING", price: 1000, gatewayCharge: 30, total: 1030, status, paidAt: status === "PAID" ? new Date("2027-12-01T06:00:00Z") : null } });
const bearer = async (id: string) => ({ authorization: `Bearer ${await createMemberSession(id, { ttlMs: MOBILE_SESSION_MS })}` });
const ctx = (id: string) => ({ params: Promise.resolve({ id }) });

beforeEach(async () => {
  process.env.APP_ORIGIN = "https://one.example.test";
  await resetData();
  await db.member.deleteMany({ where: { emailKey: { startsWith: "mbl-" } } });
  await db.chapter.deleteMany({ where: { name: "Mbl College" } });
  const ch = await db.chapter.create({ data: { kind: "COLLEGE", name: "Mbl College", seats: 5, startsOn: new Date("2026-11-01"), endsOn: new Date("2028-10-31") } });
  own = (await mk("own")).id; other = (await mk("other")).id; college = (await mk("college", ch.id)).id;
});

describe("mobile billing", () => {
  it("returns the web page's figures and the website renew address; a college-paid member gets nothing", async () => {
    expect(await mobileBilling(college, NOW)).toBeNull();
    const b = await mobileBilling(own, NOW);
    expect(b).toMatchObject({ status: "active", start: "2026-12-15", lastDay: "2027-12-14", due: "2027-12-15", price: 1000, gatewayPercent: 3, open: true, renewUrl: "https://one.example.test/renew" });
  });

  it("lists every payment with its status and says which can have a receipt", async () => {
    const paid = await pay(own, "PAID"); await pay(own, "NOT_PAID"); await pay(own, "CONFIRMING");
    const b = await mobileBilling(own, NOW);
    expect(b!.history.map((h) => [h.status, h.receipt]).sort()).toEqual([["CONFIRMING", false], ["NOT_PAID", false], ["PAID", true]]);
    expect(b!.history.find((h) => h.status === "PAID")!.id).toBe(paid.id);
  });

  it("a receipt link works for the member's own paid payment only and carries no member id", async () => {
    const paid = await pay(own, "PAID"); const unpaid = await pay(own, "NOT_PAID"); const theirs = await pay(other, "PAID");
    const { url } = await receiptFileLink(own, paid.id, NOW.getTime());
    expect(url).not.toContain(own);
    await expect(receiptFileLink(own, unpaid.id)).rejects.toMatchObject({ status: 404 });
    await expect(receiptFileLink(own, theirs.id)).rejects.toMatchObject({ status: 404 });
    await expect(receiptFileLink(college, paid.id)).rejects.toMatchObject({ status: 403 });
    const q = new URL(url).searchParams;
    expect((await receiptFileFor(q, NOW.getTime()))?.id).toBe(paid.id);
    expect(await receiptFileFor(q, NOW.getTime() + 6 * 60 * 1000)).toBeNull(); // five minutes only
    q.set("id", theirs.id);
    expect(await receiptFileFor(q, NOW.getTime())).toBeNull(); // changed address
  });

  it("the routes: 401 without a session, 404 for a college member, a PDF from the signed link", async () => {
    const paid = await pay(own, "PAID");
    expect((await billingGET(new Request("http://localhost/api/mobile/billing"))).status).toBe(401);
    expect((await billingGET(new Request("http://localhost/api/mobile/billing", { headers: await bearer(college) }))).status).toBe(404);
    const ok = await billingGET(new Request("http://localhost/api/mobile/billing", { headers: await bearer(own) }));
    expect(ok.status).toBe(200);
    expect(ok.headers.get("cache-control")).toBe("no-store");
    const l = await linkPOST(new Request("http://localhost/x", { method: "POST", headers: await bearer(own) }), ctx(paid.id));
    expect(l.status).toBe(200);
    const url = (await l.json()).url as string;
    const f = await fileGET(new Request(url));
    expect(f.status).toBe(200);
    expect(f.headers.get("content-type")).toBe("application/pdf");
    expect(Buffer.from(await f.arrayBuffer()).subarray(0, 4).toString()).toBe("%PDF");
    expect((await fileGET(new Request(url.replace(/sig=[^&]+/, "sig=bad")))).status).toBe(404);
  });

  it("Home says whether the member has Billing (so More can hide the row)", async () => {
    expect((await mobileHome(own)).hasBilling).toBe(true);
    expect((await mobileHome(college)).hasBilling).toBe(false);
  });
});
