import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { signInSpeakers } from "@/server/public-stats";

beforeEach(async () => {
  await db.osfEpisodeSpeakers.deleteMany();
  await db.osfTips.deleteMany();
  await db.osfSpeakers.deleteMany();
});

describe("Sign-in page speakers (canvas 01)", () => {
  it("SPF-01 only shown and starred speakers appear, ones with a photo first, https photos only, public fields only", async () => {
    const mk = (name: string, over: Record<string, unknown> = {}) =>
      db.osfSpeakers.create({ data: { name, honorific: null, designation: "Engineer", company: "Acme", is_published: true, is_featured: true, photo_url: "https://cdn.example.test/p.jpg", bio: "private bio", ...over } });
    await mk("No photo", { photo_url: null });
    await mk("With photo");
    await mk("Plain http photo", { photo_url: "http://cdn.example.test/p.jpg" });
    await mk("Hidden", { is_published: false });
    await mk("Not starred", { is_featured: false });
    await mk("Dr photo", { honorific: "Dr." });
    const list = await signInSpeakers();
    expect(list.map((s) => s.name).sort()).toEqual(["Dr. Dr photo", "No photo", "Plain http photo", "With photo"].sort());
    expect(list.slice(0, 2).every((s) => s.photo !== null)).toBe(true);
    expect(list.find((s) => s.name === "Plain http photo")!.photo).toBeNull();
    expect(list[0]).toEqual({ id: expect.any(Number), name: expect.any(String), role: "Engineer · Acme", photo: expect.anything() });
    expect(JSON.stringify(list)).not.toContain("private bio");
  });
  it("SPF-02 no starred speakers gives an empty list, so the page shows no floating cards", async () => {
    expect(await signInSpeakers()).toEqual([]);
  });
});
