import { describe, it, expect, beforeEach } from "vitest";
import { db } from "@/lib/db";
import { clearOsfContent, makeAdmin, resetData } from "../helpers";
import { deleteTip, getTip, listTips, saveTip, tipChoices, tipsCsv } from "@/server/tips";
import type { SessionAdmin } from "@/server/auth/session";

const asSession = (a: { id: string; email: string; name: string; role: SessionAdmin["role"] }): SessionAdmin => ({ id: a.id, email: a.email, name: a.name, role: a.role, totpEnabled: true, canExport: false });
let su: SessionAdmin;
let other: SessionAdmin;
let ep: number;
let sp: number;

beforeEach(async () => {
  await resetData();
  await clearOsfContent();
  su = asSession((await makeAdmin("SUPER_ADMIN")).admin);
  other = asSession((await makeAdmin("ADMIN")).admin);
  await db.osfDomains.createMany({ data: [{ key: "security", label: "Security" }, { key: "cloud", label: "Cloud", is_active: false }] });
  ep = (await db.osfEpisodes.create({ data: { episode_number: 7, title: "Seven" } })).id;
  sp = (await db.osfSpeakers.create({ data: { name: "Meena" } })).id;
});

describe("tips", () => {
  it("TIP01 a tip is saved, listed with its episode and speaker; draft until published; the first publish time is kept", async () => {
    const { id } = await saveTip(su, null, { text: " Read the source. ", episode_id: String(ep), speaker_id: String(sp), domain: "security", published: false });
    let t = (await getTip(su, id))!;
    expect(t).toMatchObject({ text: "Read the source.", episode_number: 7, speaker_name: "Meena", domain: "security", published_at: null });
    await saveTip(su, id, { text: "Read the source.", published: true });
    t = (await getTip(su, id))!;
    const first = t.published_at;
    expect(first).not.toBeNull();
    await saveTip(su, id, { text: "Edited", published: true });
    expect((await getTip(su, id))!.published_at).toBe(first);
    await saveTip(su, id, { text: "Edited", published: false });
    expect((await getTip(su, id))!.published_at).toBeNull();
  });
  it("TIP02 limits and links: text required and 500 at most, a missing episode, speaker or domain is refused", async () => {
    await expect(saveTip(su, null, { text: " " })).rejects.toThrow(/Tip is required/);
    await expect(saveTip(su, null, { text: "x".repeat(501) })).rejects.toThrow(/500/);
    await expect(saveTip(su, null, { text: "ok", episode_id: 99999 })).rejects.toThrow(/does not exist/);
    await expect(saveTip(su, null, { text: "ok", speaker_id: 99999 })).rejects.toThrow(/does not exist/);
    await expect(saveTip(su, null, { text: "ok", domain: "nope" })).rejects.toThrow(/valid domain/);
    await expect(saveTip(su, 99999, { text: "ok" })).rejects.toThrow(/not found/);
    expect(await db.osfTips.count()).toBe(0);
  });
  it("TIP03 only one tip of the week: setting one clears the previous", async () => {
    const a = await saveTip(su, null, { text: "A", is_tip_of_week: true });
    const b = await saveTip(su, null, { text: "B", is_tip_of_week: true });
    expect((await getTip(su, a.id))!.is_tip_of_week).toBe(false);
    expect((await getTip(su, b.id))!.is_tip_of_week).toBe(true);
    await saveTip(su, b.id, { text: "B", is_tip_of_week: true });
    expect((await listTips(su, { week: "yes" })).total).toBe(1);
  });
  it("TIP04 search, domain and status filters, sorting and pages; CSV escapes formulas", async () => {
    for (let i = 1; i <= 12; i++) await saveTip(su, null, { text: `Tip ${String(i).padStart(2, "0")}`, domain: i % 2 ? "security" : null, published: i <= 4 });
    await saveTip(su, null, { text: "=HYPERLINK(\"x\")", published: true });
    expect((await listTips(su, {})).data).toHaveLength(10);
    expect((await listTips(su, { page: "2" })).data).toHaveLength(3);
    expect((await listTips(su, { search: "tip 0" })).total).toBe(9);
    expect((await listTips(su, { domain: "security" })).total).toBe(6);
    expect((await listTips(su, { status: "published" })).total).toBe(5);
    expect((await listTips(su, { sort: "text" })).data[0]!.text).toBe("=HYPERLINK(\"x\")");
    const csv = await tipsCsv(su, {});
    expect(csv.split("\r\n")[0]).toBe("Tip,Episode,Speaker,Domain,Tip of the week,Status,Published at,Created at");
    expect(csv).toContain("\"'=HYPERLINK(\"\"x\"\")\"");
  });
  it("TIP05 delete is audited and a missing tip is refused; choices hide a hidden domain unless in use", async () => {
    const { id } = await saveTip(su, null, { text: "Bye", domain: "cloud" });
    expect((await tipChoices(su)).domains.map((d) => d.key)).toEqual(["security"]);
    expect((await tipChoices(su, "cloud")).domains.map((d) => d.key).sort()).toEqual(["cloud", "security"]);
    await deleteTip(su, id);
    await expect(deleteTip(su, id)).rejects.toThrow(/not found/);
    expect(await db.auditLog.count({ where: { action: "tip.delete" } })).toBe(1);
  });
  it("TIP06 only a Super Admin", async () => {
    await expect(saveTip(other, null, { text: "x" })).rejects.toThrow(/Only a Super Admin/);
    await expect(listTips(other, {})).rejects.toThrow(/Only a Super Admin/);
    await expect(deleteTip(other, 1)).rejects.toThrow(/Only a Super Admin/);
    await expect(tipsCsv(other, {})).rejects.toThrow(/Only a Super Admin/);
  });
});
