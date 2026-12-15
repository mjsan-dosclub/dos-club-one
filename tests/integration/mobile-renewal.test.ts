import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { createMemberSession } from "@/server/identity/session";
import { MOBILE_SESSION_MS } from "@/server/mobile/token";
import { mobileRenewal } from "@/server/mobile/renewal";
import { GET as renewalGET } from "@/app/api/mobile/renewal/route";
import { POST as cardPOST } from "@/app/api/mobile/renewal/id-card/route";
import { DELETE as claimDELETE } from "@/app/api/mobile/renewal/claim/route";
import { POST as payPOST } from "@/app/api/mobile/renewal/pay/route";
import { GET as statusGET } from "@/app/api/mobile/renewal/status/route";
import { reportRenewal } from "@/server/renewal";
import { resetData } from "../helpers";

// Boards M26 to M28 (Renew), DC-298. Same figures and rules as the web page; the payment is made on the website.
const NOW = new Date("2027-12-01T06:00:00Z");
let a: string, b: string, college: string;
const mk = (tag: string, passOutYear: number, chapterId?: string) =>
  db.member.create({ data: { name: `Mrn ${tag}`, email: `mrn-${tag}@example.test`, emailKey: `mrn-${tag}@example.test`, status: "ACTIVE", activatedAt: new Date("2026-12-15T06:00:00Z"), passOutYear, yearOfStudy: "2nd year", chapterId } });
const bearer = async (id: string) => ({ authorization: `Bearer ${await createMemberSession(id, { ttlMs: MOBILE_SESSION_MS })}` });
const JPG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]);
type Card = { name?: string; type?: string; bytes?: Uint8Array };
const card = async (id: string, c: Card | null, level = "Master's") => {
  const q = new URLSearchParams({ degreeLevel: level, fileName: c?.name ?? "id.jpg" });
  return cardPOST(new Request(`http://localhost/api/mobile/renewal/id-card?${q}`, { method: "POST", headers: { ...(await bearer(id)), "content-type": c?.type ?? "image/jpeg" }, body: Buffer.from(c ? (c.bytes ?? JPG) : new Uint8Array(0)) }));
};
const wipe = async () => {
  await db.member.deleteMany({ where: { emailKey: { startsWith: "mrn-" } } });
  await db.chapter.deleteMany({ where: { name: "Mrn College" } });
};

beforeEach(async () => {
  process.env.RENEWAL_PAY_URL = "https://pay.example.test/renew";
  await resetData();
  await wipe();
  const ch = await db.chapter.create({ data: { kind: "COLLEGE", name: "Mrn College", seats: 5, startsOn: new Date("2026-11-01"), endsOn: new Date("2028-10-31") } });
  a = (await mk("a", 2030)).id; b = (await mk("b", 2025)).id; college = (await mk("college", 2030, ch.id)).id;
});
afterAll(wipe);

describe("mobile renewal", () => {
  it("gives the web page's figures; a college-held seat gets nothing", async () => {
    expect(await mobileRenewal(college, NOW)).toBeNull();
    const r = await mobileRenewal(a, NOW);
    expect(r).toMatchObject({ state: "renew", due: "2027-12-15", lastDay: "2027-12-14", passOutYear: 2030, yearOptions: ["3rd year", "4th year", "Passed out"], claim: null, canPay: true });
    expect(r!.quote).toMatchObject({ tier: "STUDYING", price: 1000, gatewayPercent: 3 });
    expect((await mobileRenewal(b, NOW))!.quote).toMatchObject({ tier: "OVER_1Y", price: 5000 });
  });

  it("the ID card: a JPG starts a claim under review; anything else is refused with the web's message; withdrawing removes it", async () => {
    expect((await card(a, {})).status).toBe(200);
    expect(await mobileRenewal(a, NOW)).toMatchObject({ claim: { status: "UNDER_REVIEW", degreeLevel: "Master's", fileName: "id.jpg" }, canPay: false, quote: { tier: "MASTERS", price: 1000 } });
    const png = await card(a, { name: "id.png", type: "image/png" });
    expect(png.status).toBe(400);
    expect(((await png.json()) as { error: string }).error).toBe("The ID card must be a JPG.");
    expect((await card(a, { bytes: new Uint8Array([1, 2, 3]) })).status).toBe(400); // wrong first bytes
    expect((await card(a, null)).status).toBe(400);
    expect((await card(a, { name: "big.jpg", bytes: new Uint8Array(3 * 1024 * 1024 + 1).fill(0xff) })).status).toBe(400);
    const del = await claimDELETE(new Request("http://localhost/api/mobile/renewal/claim", { method: "DELETE", headers: await bearer(a) }));
    expect(del.status).toBe(200);
    expect((await mobileRenewal(a, NOW))!.claim).toBeNull();
  });

  it("Continue to payment: waits for an approved card, then gives the payment page; the status is the member's own", async () => {
    await card(b, {});
    const blocked = await payPOST(new Request("http://localhost/api/mobile/renewal/pay", { method: "POST", headers: await bearer(b), body: JSON.stringify({ yearOfStudy: "Passed out" }) }));
    expect(blocked.status).toBe(409); // not approved yet
    const bad = await payPOST(new Request("http://localhost/api/mobile/renewal/pay", { method: "POST", headers: await bearer(a), body: JSON.stringify({ yearOfStudy: "1st year" }) }));
    expect(bad.status).toBe(400);
    const ok = await payPOST(new Request("http://localhost/api/mobile/renewal/pay", { method: "POST", headers: await bearer(a), body: JSON.stringify({ yearOfStudy: "3rd year" }) }));
    expect(ok.status).toBe(200);
    const { id, url } = (await ok.json()) as { id: string; url: string };
    expect(url).toBe(`https://pay.example.test/renew?ref=${id}`);
    const st = (b2: string) => statusGET(new Request(`http://localhost/api/mobile/renewal/status?id=${id}`, { headers: { authorization: `Bearer ${b2}` } }));
    const mine = await st((await bearer(a)).authorization.slice(7));
    expect(await mine.json()).toMatchObject({ status: "CONFIRMING", renewedUntil: null });
    expect((await st((await bearer(b)).authorization.slice(7))).status).toBe(404);
    await reportRenewal(id, "PAID", "pay_demo");
    expect(await (await st((await bearer(a)).authorization.slice(7))).json()).toMatchObject({ status: "PAID", renewedUntil: expect.any(String), termStart: expect.any(String) });
  });

  it("every route needs a phone session; a college member gets 404 from the page", async () => {
    expect((await renewalGET(new Request("http://localhost/api/mobile/renewal"))).status).toBe(401);
    expect((await renewalGET(new Request("http://localhost/api/mobile/renewal", { headers: await bearer(college) }))).status).toBe(404);
    const ok = await renewalGET(new Request("http://localhost/api/mobile/renewal", { headers: await bearer(a) }));
    expect(ok.status).toBe(200);
    expect(ok.headers.get("cache-control")).toBe("no-store");
    expect((await statusGET(new Request("http://localhost/api/mobile/renewal/status?id=x"))).status).toBe(401);
  });
});
