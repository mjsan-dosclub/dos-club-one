import { describe, it, expect, beforeEach } from "vitest";
import { db } from "@/lib/db";
import { clearOsfContent, makeAdmin, resetData } from "../helpers";
import { getSpeaker, listSpeakers, saveSpeaker, setSpeakerFeatured, speakerDomainChoices, speakersCsv } from "@/server/speakers";
import type { SessionAdmin } from "@/server/auth/session";

const asSession = (a: { id: string; email: string; name: string; role: SessionAdmin["role"] }): SessionAdmin => ({ id: a.id, email: a.email, name: a.name, role: a.role, totpEnabled: true, canExport: false });
let su: SessionAdmin;
let other: SessionAdmin;

beforeEach(async () => {
  await resetData();
  await clearOsfContent();
  su = asSession((await makeAdmin("SUPER_ADMIN")).admin);
  other = asSession((await makeAdmin("ADMIN")).admin);
  await db.osfDomains.createMany({ data: [{ key: "security", label: "Security" }, { key: "cloud", label: "Cloud", is_active: false }] });
});

describe("speakers", () => {
  it("SPK01 a speaker is saved with trimmed fields, domains and no duplicates in the domain list", async () => {
    const { id } = await saveSpeaker(su, null, { name: "  Meena Iyer ", honorific: "Dr.", designation: " CISO ", company: "Acme", bio: "Bio", linkedin_url: "https://www.linkedin.com/in/meena", domains: ["security", "security"], is_published: true });
    expect(await getSpeaker(su, id)).toMatchObject({ name: "Meena Iyer", honorific: "Dr.", designation: "CISO", company: "Acme", domains: ["security"], domain_labels: ["Security"], is_published: true, is_featured: false, photo_url: null });
  });
  it("SPK02 limits and messages: name required, lengths, LinkedIn address, unknown domain", async () => {
    await expect(saveSpeaker(su, null, { name: " " })).rejects.toThrow(/Name is required/);
    await expect(saveSpeaker(su, null, { name: "x".repeat(121) })).rejects.toThrow(/120/);
    await expect(saveSpeaker(su, null, { name: "A", honorific: "x".repeat(21) })).rejects.toThrow(/20/);
    await expect(saveSpeaker(su, null, { name: "A", bio: "x".repeat(1201) })).rejects.toThrow(/1200/);
    await expect(saveSpeaker(su, null, { name: "A", linkedin_url: "http://linkedin.com/in/a" })).rejects.toThrow(/https:\/\/www\.linkedin\.com/);
    await expect(saveSpeaker(su, null, { name: "A", linkedin_url: "https://evil.example.test/linkedin.com/" })).rejects.toThrow(/LinkedIn URL/);
    await expect(saveSpeaker(su, null, { name: "A", domains: ["nope"] })).rejects.toThrow(/valid domains/);
    await expect(saveSpeaker(su, null, { name: "A", photo_url: "http://x.test/a.png" })).rejects.toThrow(/https/);
    await expect(saveSpeaker(su, 99999, { name: "A" })).rejects.toThrow(/not found/);
    expect(await db.osfSpeakers.count()).toBe(0);
  });
  it("SPK03 the name is unique whatever the letter case; the same speaker can be saved again", async () => {
    const a = await saveSpeaker(su, null, { name: "Meena Iyer" });
    await expect(saveSpeaker(su, null, { name: "meena iyer" })).rejects.toThrow(/already exists/);
    await saveSpeaker(su, a.id, { name: "MEENA IYER" });
    const b = await saveSpeaker(su, null, { name: "Ravi" });
    await expect(saveSpeaker(su, b.id, { name: "meena iyer" })).rejects.toThrow(/already exists/);
  });
  it("SPK04 the photo is kept when the form leaves it out, replaced when sent, removed when blank", async () => {
    const { id } = await saveSpeaker(su, null, { name: "Meena", photo_url: "https://cdn.example.test/a.webp" });
    await saveSpeaker(su, id, { name: "Meena" });
    expect((await getSpeaker(su, id))!.photo_url).toBe("https://cdn.example.test/a.webp");
    await saveSpeaker(su, id, { name: "Meena", photo_url: "https://cdn.example.test/b.webp" });
    expect((await getSpeaker(su, id))!.photo_url).toBe("https://cdn.example.test/b.webp");
    await saveSpeaker(su, id, { name: "Meena", photo_url: "" });
    expect((await getSpeaker(su, id))!.photo_url).toBeNull();
  });
  it("SPK05 editing a speaker updates the presenter on every linked event, with several speakers joined", async () => {
    const a = await saveSpeaker(su, null, { name: "Meena", honorific: "Dr.", designation: "CISO", company: "Acme", photo_url: "https://cdn.example.test/a.webp" });
    const b = await saveSpeaker(su, null, { name: "Ravi" });
    const solo = await db.osfEpisodes.create({ data: { episode_number: 1, title: "One" } });
    const duo = await db.osfEpisodes.create({ data: { episode_number: 2, title: "Two" } });
    await db.osfEpisodeSpeakers.createMany({ data: [{ episode_id: solo.id, speaker_id: a.id, sort: 0 }, { episode_id: duo.id, speaker_id: a.id, sort: 0 }, { episode_id: duo.id, speaker_id: b.id, sort: 1 }] });
    await saveSpeaker(su, a.id, { name: "Meena Iyer", honorific: "Prof.", designation: "Head of Security", company: "Beta" });
    expect(await db.osfEpisodes.findUniqueOrThrow({ where: { id: solo.id }, omit: { presenter_photo_url: false } })).toMatchObject({ presenter_name: "Prof. Meena Iyer", presenter_designation: "Head of Security, Beta", presenter_photo_url: "https://cdn.example.test/a.webp" });
    expect((await db.osfEpisodes.findUniqueOrThrow({ where: { id: duo.id } })).presenter_name).toBe("Prof. Meena Iyer & Ravi");
  });
  it("SPK06 list: search, domain, shown or hidden, featured, sort, pages; the star is audited and keeps the updated time; CSV escapes formulas", async () => {
    for (let i = 1; i <= 12; i++) await saveSpeaker(su, null, { name: `Speaker ${String(i).padStart(2, "0")}`, company: i === 3 ? "=cmd" : "Acme", domains: i % 2 ? ["security"] : [], is_published: i !== 4 });
    expect((await listSpeakers(su, {})).data).toHaveLength(10);
    expect((await listSpeakers(su, { page: "2" })).data).toHaveLength(2);
    expect((await listSpeakers(su, { search: "speaker 0" })).total).toBe(9);
    expect((await listSpeakers(su, { domain: "security" })).total).toBe(6);
    expect((await listSpeakers(su, { status: "hidden" })).total).toBe(1);
    expect((await listSpeakers(su, { sort: "name_desc" })).data[0]!.name).toBe("Speaker 12");
    const target = (await listSpeakers(su, {})).data[0]!;
    await setSpeakerFeatured(su, target.id, true);
    expect((await listSpeakers(su, { featured: "yes" })).data.map((s) => s.id)).toEqual([target.id]);
    expect((await getSpeaker(su, target.id))!.updated_at).toBe(target.updated_at);
    expect(await db.auditLog.count({ where: { action: "speaker.feature" } })).toBe(1);
    await expect(setSpeakerFeatured(su, 99999, true)).rejects.toThrow(/not found/);
    const csv = await speakersCsv(su, {});
    expect(csv.split("\r\n")[0]).toBe("Name,Honorific,Designation,Company,Domains,LinkedIn,Website,Featured,Episodes,Updated at");
    expect(csv).toContain("'=cmd");
  });
  it("SPK07 domain choices hide a hidden domain unless the speaker already has it", async () => {
    expect((await speakerDomainChoices(su)).map((d) => d.key)).toEqual(["security"]);
    expect((await speakerDomainChoices(su, ["cloud"])).map((d) => d.key).sort()).toEqual(["cloud", "security"]);
  });
  it("SPK08 only a Super Admin", async () => {
    await expect(saveSpeaker(other, null, { name: "A" })).rejects.toThrow(/Only a Super Admin/);
    await expect(listSpeakers(other, {})).rejects.toThrow(/Only a Super Admin/);
    await expect(setSpeakerFeatured(other, 1, true)).rejects.toThrow(/Only a Super Admin/);
    await expect(speakersCsv(other, {})).rejects.toThrow(/Only a Super Admin/);
  });
});
