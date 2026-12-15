import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { GET } from "@/app/api/mobile/sign-in-speakers/route";

beforeEach(async () => {
  await db.osfEpisodeSpeakers.deleteMany();
  await db.osfTips.deleteMany();
  await db.osfSpeakers.deleteMany();
});

const req = (ip: string) => new Request("https://one.test/api/mobile/sign-in-speakers", { headers: { "x-forwarded-for": ip } });

describe("Phone first screen speakers (DC-349)", () => {
  it("MSS-01 needs no sign-in, lists starred shown speakers with id, name and picture only", async () => {
    await db.osfSpeakers.create({ data: { name: "Star", designation: "CTO", company: "Acme", bio: "private bio", is_published: true, is_featured: true, photo_url: "https://cdn.example.test/p.jpg" } });
    await db.osfSpeakers.create({ data: { name: "Hidden", is_published: false, is_featured: true } });
    await db.osfSpeakers.create({ data: { name: "Not starred", is_published: true, is_featured: false } });
    const res = await GET(req("198.51.100.60"));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.speakers).toEqual([{ id: expect.any(Number), name: "Star", photo: "https://cdn.example.test/p.jpg" }]);
    const text = JSON.stringify(body);
    expect(text).not.toContain("private bio");
    expect(text).not.toContain("Acme");
  });

  it("MSS-02 no starred speakers gives an empty list", async () => {
    expect(await (await GET(req("198.51.100.61"))).json()).toEqual({ speakers: [] });
  });

  it("MSS-03 an address over the limit gets 429", async () => {
    let last = 200;
    for (let i = 0; i < 100 && last !== 429; i++) last = (await GET(req("198.51.100.62"))).status;
    expect(last).toBe(429);
  });
});
