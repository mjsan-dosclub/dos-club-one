import { describe, it, expect, beforeEach } from "vitest";
import { db } from "@/lib/db";
import { clearOsfContent, makeAdmin, resetData } from "../helpers";
import { addDomain, getClubStats, listDomains, saveClubStats, updateDomain } from "@/server/site-settings";
import { domainKey } from "@/lib/domains";
import type { SessionAdmin } from "@/server/auth/session";

const asSession = (a: { id: string; email: string; name: string; role: SessionAdmin["role"] }): SessionAdmin => ({ id: a.id, email: a.email, name: a.name, role: a.role, totpEnabled: true, canExport: false });
let su: SessionAdmin;
let other: SessionAdmin;

beforeEach(async () => {
  await resetData();
  await clearOsfContent();
  su = asSession((await makeAdmin("SUPER_ADMIN")).admin);
  other = asSession((await makeAdmin("ADMIN")).admin);
});

describe("domain keys (OSF)", () => {
  it("SET01 keys are lower case with underscores, & becomes and, at most 40", () => {
    expect(domainKey("Data & Analytics")).toBe("data_and_analytics");
    expect(domainKey("  AI / ML!! ")).toBe("ai_ml");
    expect(domainKey("x".repeat(60))).toHaveLength(40);
    expect(domainKey("!!!")).toBe("");
  });
});

describe("club numbers (Site settings)", () => {
  it("SET02 saved trimmed, shown back, audited; none yet reads as empty", async () => {
    expect(await getClubStats(su)).toEqual([]);
    await saveClubStats(su, [{ value: " 6000+ ", label: " in the DOS community " }]);
    expect(await getClubStats(su)).toEqual([{ value: "6000+", label: "in the DOS community" }]);
    await saveClubStats(su, [{ value: "20", label: "episodes" }]);
    expect(await db.auditLog.count({ where: { action: "site_settings.club_stats" } })).toBe(2);
  });
  it("SET03 limits: up to 8 pairs, value 20, label 40, nothing blank", async () => {
    const pair = (i: number) => ({ value: String(i), label: `L${i}` });
    await saveClubStats(su, Array.from({ length: 8 }, (_, i) => pair(i)));
    await expect(saveClubStats(su, Array.from({ length: 9 }, (_, i) => pair(i)))).rejects.toThrow(/up to 8/);
    await expect(saveClubStats(su, [{ value: "x".repeat(21), label: "a" }])).rejects.toThrow(/20 characters/);
    await expect(saveClubStats(su, [{ value: "1", label: "x".repeat(41) }])).rejects.toThrow(/40 characters/);
    await expect(saveClubStats(su, [{ value: " ", label: "a" }])).rejects.toThrow(/needs a value/);
    await expect(saveClubStats(su, "nope")).rejects.toThrow(/up to 8/);
  });
  it("SET04 only a Super Admin", async () => {
    await expect(saveClubStats(other, [])).rejects.toThrow(/Only a Super Admin/);
    await expect(getClubStats(other)).rejects.toThrow(/Only a Super Admin/);
  });
});

describe("domains", () => {
  it("SET05 add gets a key from its name and the next sort; a duplicate name is refused whatever the letter case", async () => {
    const a = await addDomain(su, "Data & Analytics");
    expect(a).toEqual({ key: "data_and_analytics", label: "Data & Analytics" });
    await addDomain(su, "Security");
    expect((await listDomains(su)).map((d) => [d.key, d.sort])).toEqual([["data_and_analytics", 1], ["security", 2]]);
    await expect(addDomain(su, "data & ANALYTICS")).rejects.toThrow(/already exists/);
    await expect(addDomain(su, "!!!")).rejects.toThrow(/letters or numbers/);
    await expect(addDomain(su, " ")).rejects.toThrow(/required/);
    await expect(addDomain(su, "x".repeat(41))).rejects.toThrow(/40 characters/);
  });
  it("SET06 rename or hide keeps the key; counts of speakers and episodes; a clash with another name is refused", async () => {
    await addDomain(su, "Security");
    await addDomain(su, "Cloud");
    await db.osfSpeakers.create({ data: { name: "Meena", domains: ["security"] } });
    await db.osfEpisodes.create({ data: { episode_number: 1, title: "T", domain: "security" } });
    await updateDomain(su, "security", { label: "Cyber security", is_active: false });
    const d = (await listDomains(su)).find((x) => x.key === "security")!;
    expect(d).toMatchObject({ label: "Cyber security", is_active: false, speaker_count: 1, episode_count: 1 });
    await expect(updateDomain(su, "cloud", { label: "cyber SECURITY", is_active: true })).rejects.toThrow(/already exists/);
    await expect(updateDomain(su, "nope", { label: "X", is_active: true })).rejects.toThrow(/not found/);
    expect(await db.auditLog.count({ where: { action: "domain.update" } })).toBe(1);
  });
  it("SET07 only a Super Admin", async () => {
    await expect(addDomain(other, "X")).rejects.toThrow(/Only a Super Admin/);
    await expect(updateDomain(other, "x", { label: "X", is_active: true })).rejects.toThrow(/Only a Super Admin/);
    await expect(listDomains(other)).rejects.toThrow(/Only a Super Admin/);
  });
});
