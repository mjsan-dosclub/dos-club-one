import { beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "@/lib/db";
import { signInSpeakers } from "@/server/public-stats";

beforeEach(async () => {
  await db.osfEpisodeSpeakers.deleteMany();
  await db.osfTips.deleteMany();
  await db.osfSpeakers.deleteMany();
});

describe("Sign-in page speakers (canvas 01)", () => {
  it("SPF-01 only starred, shown speakers; ones with a picture first; OSF, storage and https pictures resolve; public fields only", async () => {
    const mk = (name: string, over: Record<string, unknown> = {}) =>
      db.osfSpeakers.create({ data: { name, honorific: null, designation: "Engineer", company: "Acme", is_published: true, is_featured: true, photo_url: "https://cdn.example.test/p.jpg", bio: "private bio", ...over } });
    await mk("No photo", { photo_url: null });
    await mk("With photo");
    await mk("Plain http photo", { photo_url: "http://cdn.example.test/p.jpg" });
    await mk("Hidden", { is_published: false });
    await mk("Not starred", { is_featured: false });
    await mk("Storage path", { photo_url: "/storage/v1/object/public/event-media/speaker.webp" });
    await mk("OSF path", { photo_url: "/api/speakers/11/photo?v=1793710452547" });
    await mk("Dr photo", { honorific: "Dr." });
    vi.stubEnv("SUPABASE_URL", "https://proj.supabase.example.test");
    const list = await signInSpeakers(20, { osfPhotos: async () => new Map<number, string>() }); // the OSF list is readable and says nobody else has a picture
    vi.unstubAllEnvs();
    expect(list.map((s) => s.name).sort()).toEqual(["Dr. Dr photo", "No photo", "OSF path", "Plain http photo", "Storage path", "With photo"].sort());
    expect(list.slice(0, 4).map((s) => s.name).sort()).toEqual(["Dr. Dr photo", "OSF path", "Storage path", "With photo"]); // pictures first
    expect(list.find((s) => s.name === "Storage path")!.photo).toBe("https://proj.supabase.example.test/storage/v1/object/public/event-media/speaker.webp");
    expect(list.find((s) => s.name === "OSF path")!.photo).toBe("https://open-source-friday.onrender.com/api/speakers/11/photo?v=1793710452547");
    expect(list.find((s) => s.name === "Plain http photo")!.photo).toBeNull();
    expect(list[0]).toEqual({ id: expect.any(Number), name: expect.any(String), role: "Engineer · Acme", photo: expect.anything() });
    expect(JSON.stringify(list)).not.toContain("private bio");
  });
  it("SPF-04 a speaker with no usable stored address gets the picture the OSF list names; an unreadable list still tries the OSF picture address; no picture on OSF means initials", async () => {
    const a = await db.osfSpeakers.create({ data: { name: "On OSF", is_published: true, is_featured: true, photo_url: null } });
    const b = await db.osfSpeakers.create({ data: { name: "Not on OSF", is_published: true, is_featured: true, photo_url: null } });
    const listed = await signInSpeakers(6, { osfPhotos: async () => new Map([[a.id, `/api/speakers/${a.id}/photo?v=123`]]) });
    expect(listed.map((s) => [s.name, s.photo])).toEqual([["On OSF", `https://open-source-friday.onrender.com/api/speakers/${a.id}/photo?v=123`], ["Not on OSF", null]]);
    const unreadable = await signInSpeakers(6, { osfPhotos: async () => null });
    expect(unreadable.every((s) => s.photo?.startsWith("https://open-source-friday.onrender.com/api/speakers/"))).toBe(true);
    expect(unreadable.map((s) => s.id).sort()).toEqual([a.id, b.id].sort());
  });
  it("SPF-03 the order changes between visits and the limit is kept", async () => {
    for (let i = 0; i < 12; i++) await db.osfSpeakers.create({ data: { name: `Star ${i}`, is_published: true, is_featured: true, photo_url: "https://cdn.example.test/p.jpg" } });
    const seen = new Set<string>();
    for (let i = 0; i < 12; i++) { const l = await signInSpeakers(3); expect(l).toHaveLength(3); seen.add(l.map((s) => s.id).join(",")); }
    expect(seen.size).toBeGreaterThan(1);
  });
  it("SPF-02 no starred speakers gives an empty list, so the page shows no floating cards", async () => {
    expect(await signInSpeakers()).toEqual([]);
  });
});
