import { beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "@/lib/db";
import { signInSpeakers } from "@/server/public-stats";

beforeEach(async () => {
  await db.osfEpisodeSpeakers.deleteMany();
  await db.osfTips.deleteMany();
  await db.osfSpeakers.deleteMany();
});

describe("Sign-in page speakers (canvas 01)", () => {
  it("SPF-01 published speakers appear, ones with a stored photo first (starred before others), https photos only, public fields only", async () => {
    const mk = (name: string, over: Record<string, unknown> = {}) =>
      db.osfSpeakers.create({ data: { name, honorific: null, designation: "Engineer", company: "Acme", is_published: true, is_featured: true, photo_url: "https://cdn.example.test/p.jpg", bio: "private bio", ...over } });
    await mk("No photo", { photo_url: null });
    await mk("With photo");
    await mk("Plain http photo", { photo_url: "http://cdn.example.test/p.jpg" });
    await mk("Hidden", { is_published: false });
    await mk("Not starred", { is_featured: false });
    await mk("Storage path", { photo_url: "/storage/v1/object/public/event-media/speaker.webp" });
    await mk("Dr photo", { honorific: "Dr." });
    vi.stubEnv("SUPABASE_URL", "https://proj.supabase.example.test");
    const list = await signInSpeakers();
    vi.unstubAllEnvs();
    expect(list.map((s) => s.name).sort()).toEqual(["Dr. Dr photo", "No photo", "Not starred", "Plain http photo", "Storage path", "With photo"].sort());
    expect(list.slice(0, 4).every((s) => s.photo !== null)).toBe(true);
    expect(list.slice(0, 3).map((s) => s.name).sort()).toEqual(["Dr. Dr photo", "Storage path", "With photo"]); // starred with photo first
    expect(list[3].name).toBe("Not starred");
    expect(list.find((s) => s.name === "Storage path")!.photo).toBe("https://proj.supabase.example.test/storage/v1/object/public/event-media/speaker.webp");
    expect(list.find((s) => s.name === "Plain http photo")!.photo).toBeNull();
    expect(list[0]).toEqual({ id: expect.any(Number), name: expect.any(String), role: "Engineer · Acme", photo: expect.anything() });
    expect(JSON.stringify(list)).not.toContain("private bio");
  });
  it("SPF-02 no published speakers gives an empty list, so the page shows no floating cards", async () => {
    expect(await signInSpeakers()).toEqual([]);
  });
});
