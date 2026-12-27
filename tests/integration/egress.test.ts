import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { signInSpeakers } from "@/server/public-stats";
import { getSpeaker, listSpeakers, saveSpeaker } from "@/server/speakers";
import { getHackathon, listHackathons } from "@/server/hackathons";
import { createEvent, getEvent } from "@/server/events";
import { makeAdmin } from "../helpers";
import type { SessionAdmin } from "@/server/auth/session";

const superAdmin = async (): Promise<SessionAdmin> => {
  // Its own address: this file does not clear admins, so one left by an earlier file must not collide.
  const { admin: a } = await makeAdmin("SUPER_ADMIN", { email: `egress-${crypto.randomUUID()}@example.test` });
  return { id: a.id, email: a.email, name: a.name, role: a.role } as SessionAdmin;
};

// DC-363 (owner, 22 Dec 2026, "Fix the queries"): pictures stored inside rows are read only where one record is opened, so lists and student pages do not pull them out of the database.
const PIC = `data:image/webp;base64,${"A".repeat(5000)}`;
const URL_PIC = "https://pics.example.test/a.webp";
let ep = 0, sp = 0, sp2 = 0, hk = "";
beforeEach(async () => {
  await db.osfEpisodeRegistrations.deleteMany(); await db.osfHallOfFame.deleteMany(); await db.osfEpisodeSpeakers.deleteMany(); await db.osfEpisodes.deleteMany(); await db.osfSpeakers.deleteMany(); await db.hackathonEvent.deleteMany();
  ep = (await db.osfEpisodes.create({ data: { episode_number: 901, title: "Pictures", cover_photo_url: PIC, past_cover_photo_url: PIC, presenter_photo_url: PIC } })).id;
  sp = (await db.osfSpeakers.create({ data: { name: "Meena Pic", photo_url: PIC, is_published: true, is_featured: true } })).id;
  sp2 = (await db.osfSpeakers.create({ data: { name: "Ravi Link", photo_url: URL_PIC, is_published: true, is_featured: true } })).id;
  await db.osfEpisodeSpeakers.create({ data: { episode_id: ep, speaker_id: sp } });
  hk = (await db.hackathonEvent.create({ data: { title: "Pic Hack", organizer: "Org", officialUrl: "https://egr.example.test/1", bannerUrl: PIC, format: "ONLINE", regStatus: "OPEN", startsOn: new Date("2027-02-01T00:00:00Z"), endsOn: new Date("2027-02-02T00:00:00Z"), state: "APPROVED", source: "MANUAL" } })).id;
});
const long = (x: unknown) => JSON.stringify(x).includes("AAAAAAAAAAAAAAAAAAAA");

describe("picture columns are not pulled by ordinary reads", () => {
  it("EGR-01 a plain or nested read of episodes, speakers and hackathons carries no picture", async () => {
    const rows = [await db.osfEpisodes.findMany(), await db.osfSpeakers.findMany(), await db.hackathonEvent.findMany(), await db.osfEpisodeSpeakers.findMany({ include: { speakers: true, episodes: true } }), await db.osfHallOfFame.findMany()];
    expect(long(rows)).toBe(false);
  });

  it("EGR-02 the sign-in page and the speaker list still get a picture address for each kind", async () => {
    const shown = await signInSpeakers(6, { osfPhotos: async () => new Map() });
    expect(long(shown)).toBe(false);
    expect(shown.find((s) => s.id === sp)!.photo).toContain(`/api/speakers/${sp}/photo`);
    expect(shown.find((s) => s.id === sp2)!.photo).toBe(URL_PIC);
    const actor = await superAdmin();
    const list = await listSpeakers(actor, {});
    expect(long(list)).toBe(false);
    expect(list.data.find((s) => s.id === sp)!.photo_url).toBe("data:image/"); // a marker: the page asks the picture route for it
    expect(list.data.find((s) => s.id === sp2)!.photo_url).toBe(URL_PIC);
    expect(long(await listHackathons(actor, {}))).toBe(false);
  });

  it("EGR-03 opening one record to edit it still gives the real picture, so saving cannot replace it with a marker", async () => {
    const actor = await superAdmin();
    expect((await getSpeaker(actor, sp))!.photo_url).toBe(PIC);
    expect((await getHackathon(actor, hk))!.bannerUrl).toBe(PIC);
    const e = (await getEvent(ep, actor))!;
    expect([e.cover_photo_url, e.past_cover_photo_url, e.presenter_photo_url]).toEqual([PIC, PIC, PIC]);
  });

  it("EGR-04 saving a speaker or an event still copies the lead speaker's picture onto the event", async () => {
    const actor = await superAdmin();
    await db.osfEpisodes.update({ where: { id: ep }, data: { presenter_photo_url: null } });
    await saveSpeaker(actor, sp, { name: "Meena Pic", domains: [], is_published: true });
    const after = await db.osfEpisodes.findUniqueOrThrow({ where: { id: ep }, select: { presenter_photo_url: true, presenter_name: true } });
    expect(after).toEqual({ presenter_photo_url: PIC, presenter_name: "Meena Pic" });
    const made = await createEvent({ episode_number: "902", title: "Copy", certificate_title: "Copy", event_mode: "Online", zoom_meeting_id: "", event_date: "2027-03-05", event_time: "7:00 PM - 8:00 PM", speaker_ids: [sp], is_test: false }, actor);
    expect((await db.osfEpisodes.findUniqueOrThrow({ where: { id: made.id }, select: { presenter_photo_url: true } })).presenter_photo_url).toBe(PIC);
  });
});
