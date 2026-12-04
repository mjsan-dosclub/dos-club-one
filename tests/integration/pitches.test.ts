import { describe, it, expect, beforeEach } from "vitest";
import { db } from "@/lib/db";
import { clearOsfContent, makeAdmin, resetData } from "../helpers";
import { deletePitchPermanently, emptyTrash, getPitch, listPitches, newPitchCount, pitchesCsv, processThankYous, queueThankYou, restorePitch, setPitchStatus, trashIds, trashPitch } from "@/server/pitches";
import type { SessionAdmin } from "@/server/auth/session";
import type { RuntimeFlags } from "@/server/runtime-flags";
import type { EmailMessage, SendResult } from "@/server/email/send";

const asSession = (a: { id: string; email: string; name: string; role: SessionAdmin["role"] }): SessionAdmin => ({ id: a.id, email: a.email, name: a.name, role: a.role, totpEnabled: true, canExport: false });
let su: SessionAdmin;
let other: SessionAdmin;
let n = 0;

async function pitch(over: Record<string, unknown> = {}) {
  n++;
  return db.osfSpeakerApplications.create({
    data: { name: `Speaker ${n}`, email: `speaker${n}@example.test`, role_company: "CTO, Acme", speaker_role: "CTO", company: "Acme", title: `Session ${n}`, abstract: "What people will learn.", domain: "security", preferred_fridays: [new Date("2027-01-08T00:00:00Z")], mobile_number: `+9190000${String(n).padStart(5, "0")}`, preferred_call_time: "1 PM–4 PM", ...over },
  });
}
const live: RuntimeFlags = { environment: "production", production: true, zoomTestAllowlist: [] };
const dev = (allow: string[] = []): RuntimeFlags => ({ environment: "development", production: false, zoomTestAllowlist: allow });

beforeEach(async () => {
  n = 0;
  await resetData();
  await clearOsfContent();
  await db.osfSpeakerApplications.deleteMany();
  su = asSession((await makeAdmin("SUPER_ADMIN")).admin);
  other = asSession((await makeAdmin("ADMIN")).admin);
  await db.osfDomains.createMany({ data: [{ key: "security", label: "Security" }, { key: "cloud", label: "Cloud" }] });
});

describe("speaker pitches list", () => {
  it("PIT01 New is the default; all statuses with status=all; search, domain, received dates (IST), sort and pages", async () => {
    for (let i = 0; i < 12; i++) await pitch({ domain: i % 2 ? "cloud" : "security", status: i < 2 ? "contacted" : "new" });
    expect((await listPitches(su, {})).total).toBe(10);
    expect((await listPitches(su, { status: "all" })).total).toBe(12);
    expect((await listPitches(su, { status: "contacted" })).total).toBe(2);
    expect((await listPitches(su, { status: "all", page: "2" })).data).toHaveLength(2);
    expect((await listPitches(su, { status: "all", search: "speaker 1" })).total).toBe(4);
    expect((await listPitches(su, { status: "all", search: "+919000000003" })).total).toBe(1);
    expect((await listPitches(su, { status: "all", domain: "cloud" })).total).toBe(6);
    expect((await listPitches(su, { status: "all", sort: "name_desc" })).data[0]!.name).toBe("Speaker 9");
    await db.osfSpeakerApplications.updateMany({ data: { created_at: new Date("2026-11-20T10:00:00Z") } });
    const one = await pitch({ name: "Late One" });
    await db.osfSpeakerApplications.update({ where: { id: one.id }, data: { created_at: new Date("2026-12-01T19:00:00Z") } }); // 2 Dec 00:30 IST
    expect((await listPitches(su, { status: "all", from: "2026-12-02", to: "2026-12-02" })).data.map((r) => r.name)).toEqual(["Late One"]);
    expect((await listPitches(su, { status: "all", from: "2026-12-01", to: "2026-12-01" })).total).toBe(0);
  });
  it("PIT02 bad filters are refused with the OSF messages", async () => {
    await expect(listPitches(su, { status: "nope" })).rejects.toThrow(/Invalid status filter/);
    await expect(listPitches(su, { from: "2026-02-30" })).rejects.toThrow(/valid received date/);
    await expect(listPitches(su, { to: "2026-13-01" })).rejects.toThrow(/valid received date/);
    await expect(listPitches(su, { sort: "x" })).rejects.toThrow(/Invalid sort/);
  });
  it("PIT03 trashed pitches show only in the trash list; the menu count is new and not trashed; CSV escapes formulas", async () => {
    const a = await pitch({ name: "=BAD" });
    const b = await pitch();
    await trashPitch(su, b.id);
    expect((await listPitches(su, {})).data.map((r) => r.id)).toEqual([a.id]);
    expect((await listPitches(su, { status: "all" }, { trash: true })).data.map((r) => r.id)).toEqual([b.id]);
    expect(await newPitchCount(su)).toBe(1);
    const csv = await pitchesCsv(su, {});
    expect(csv.split("\r\n")[0]).toBe("Name,Role,Company,Original role & company,Mobile number,Email,LinkedIn / legacy submitted link,Domain,Session title,Callback window (IST),Status,Received (UTC)");
    expect(csv).toContain("'=BAD");
    expect(csv).not.toContain("Speaker 2");
  });
  it("PIT04 the detail has every field, Fridays as dates, and the domain name", async () => {
    const a = await pitch({ link: "https://www.linkedin.com/in/x" });
    expect(await getPitch(su, a.id)).toMatchObject({ id: a.id, domain_label: "Security", preferred_fridays: ["2027-01-08"], abstract: "What people will learn.", thank_you_status: "not_requested", link: "https://www.linkedin.com/in/x" });
    expect(await getPitch(su, 99999)).toBeNull();
  });
});

describe("speaker pitch actions", () => {
  it("PIT10 status changes, only to a valid status, only for an active enquiry, audited", async () => {
    const a = await pitch();
    await setPitchStatus(su, a.id, "scheduled");
    expect((await getPitch(su, a.id))!.status).toBe("scheduled");
    await expect(setPitchStatus(su, a.id, "maybe")).rejects.toThrow(/valid status/);
    await trashPitch(su, a.id);
    await expect(setPitchStatus(su, a.id, "new")).rejects.toThrow(/not found/);
    expect(await db.auditLog.count({ where: { action: "pitch.status" } })).toBe(1);
  });
  it("PIT11 trash, restore keeps the status, permanent delete needs DELETE PERMANENTLY and a trashed pitch", async () => {
    const a = await pitch({ status: "contacted" });
    await expect(deletePitchPermanently(su, a.id, "DELETE PERMANENTLY")).rejects.toThrow(/not found/);
    await trashPitch(su, a.id);
    await expect(trashPitch(su, a.id)).rejects.toThrow(/not found/);
    await restorePitch(su, a.id);
    expect(await getPitch(su, a.id)).toMatchObject({ status: "contacted", deleted_at: null });
    await trashPitch(su, a.id);
    await expect(deletePitchPermanently(su, a.id, "delete")).rejects.toThrow(/confirm/);
    await deletePitchPermanently(su, a.id, "DELETE PERMANENTLY");
    expect(await getPitch(su, a.id)).toBeNull();
  });
  it("PIT12 emptying the trash deletes only the reviewed list and needs EMPTY TRASH", async () => {
    const a = await pitch(), b = await pitch(), keep = await pitch();
    await trashPitch(su, a.id);
    await trashPitch(su, b.id);
    const reviewed = await trashIds(su);
    expect(reviewed).toEqual([a.id, b.id]);
    const late = await pitch();
    await trashPitch(su, late.id); // trashed after the review
    await expect(emptyTrash(su, "empty", reviewed)).rejects.toThrow(/confirm/);
    await expect(emptyTrash(su, "EMPTY TRASH", [0])).rejects.toThrow(/confirm/);
    expect(await emptyTrash(su, "EMPTY TRASH", reviewed)).toEqual({ deleted: 2 });
    expect((await db.osfSpeakerApplications.findMany({ select: { id: true }, orderBy: { id: "asc" } })).map((r) => r.id)).toEqual([keep.id, late.id]);
  });
  it("PIT13 only a Super Admin", async () => {
    const a = await pitch();
    for (const call of [() => listPitches(other, {}), () => getPitch(other, a.id), () => setPitchStatus(other, a.id, "new"), () => trashPitch(other, a.id), () => restorePitch(other, a.id), () => queueThankYou(other, a.id), () => pitchesCsv(other, {}), () => trashIds(other), () => newPitchCount(other)])
      await expect(call()).rejects.toThrow(/Only a Super Admin/);
  });
});

describe("thank-you email", () => {
  const ok = (sent: EmailMessage[]) => async (m: EmailMessage): Promise<SendResult> => { sent.push(m); return { ok: true, provider: "ses", id: "msg-1" }; };
  it("PIT20 queue once; not again while pending, sending, sent or unknown; failed and skipped can be retried", async () => {
    const a = await pitch();
    await queueThankYou(su, a.id);
    expect((await getPitch(su, a.id))!.thank_you_status).toBe("pending");
    for (const s of ["pending", "sending", "sent", "unknown"]) {
      await db.osfSpeakerApplications.update({ where: { id: a.id }, data: { thank_you_status: s } });
      await expect(queueThankYou(su, a.id)).rejects.toThrow(/already queued, sent, or has an uncertain/);
    }
    for (const s of ["failed", "skipped"]) {
      await db.osfSpeakerApplications.update({ where: { id: a.id }, data: { thank_you_status: s, thank_you_error: "x" } });
      await queueThankYou(su, a.id);
      expect(await getPitch(su, a.id)).toMatchObject({ thank_you_status: "pending", thank_you_error: null });
    }
  });
  it("PIT21 on the live site a queued email is sent once with the OSF subject and the pitch details, then marked Sent", async () => {
    const a = await pitch();
    await queueThankYou(su, a.id);
    const sent: EmailMessage[] = [];
    expect(await processThankYous(10, { mail: ok(sent), flags: live })).toEqual({ sent: 1 });
    expect(sent).toHaveLength(1);
    expect(sent[0]!.to.email).toBe(a.email);
    expect(sent[0]!.subject).toBe("Thank you for your speaker pitch | Open Source Fridays");
    expect(sent[0]!.text).toContain("Session 1");
    expect(sent[0]!.text).toContain("Security");
    expect(await getPitch(su, a.id)).toMatchObject({ thank_you_status: "sent", thank_you_error: null });
    expect(await processThankYous(10, { mail: ok(sent), flags: live })).toEqual({ sent: 0 });
    expect(sent).toHaveLength(1);
  });
  it("PIT22 outside the live site only an allow-listed address is emailed; the rest are skipped", async () => {
    const a = await pitch({ email: "ok@example.test" }), b = await pitch({ email: "real@example.test" });
    await queueThankYou(su, a.id);
    await queueThankYou(su, b.id);
    const sent: EmailMessage[] = [];
    await processThankYous(10, { mail: ok(sent), flags: dev(["ok@example.test"]) });
    expect(sent.map((m) => m.to.email)).toEqual(["ok@example.test"]);
    expect(await getPitch(su, b.id)).toMatchObject({ thank_you_status: "skipped", thank_you_error: "Test recipient is not allowlisted." });
  });
  it("PIT23 a refused email is Failed (retry allowed); an unconfirmed one is Unknown (no blind retry); a throw is Unknown", async () => {
    const a = await pitch(), b = await pitch(), c = await pitch();
    for (const p of [a, b, c]) await queueThankYou(su, p.id);
    const results: (SendResult | "throw")[] = [{ ok: false, reason: "rejected", status: 422 }, { ok: false, reason: "unavailable", status: 503 }, "throw"];
    await processThankYous(10, { flags: live, mail: async () => { const r = results.shift()!; if (r === "throw") throw new Error("network"); return r; } });
    expect((await getPitch(su, a.id))!.thank_you_status).toBe("failed");
    expect((await getPitch(su, b.id))!.thank_you_status).toBe("unknown");
    expect((await getPitch(su, c.id))!.thank_you_status).toBe("unknown");
    expect((await getPitch(su, c.id))!.thank_you_error).not.toMatch(/network/);
  });
  it("PIT24 a send stuck in Sending for 15 minutes becomes Unknown; a pitch trashed while queued is cancelled and never emailed", async () => {
    const a = await pitch(), b = await pitch();
    await db.osfSpeakerApplications.update({ where: { id: a.id }, data: { thank_you_status: "sending", thank_you_attempted_at: new Date(Date.now() - 20 * 60_000) } });
    await queueThankYou(su, b.id);
    await trashPitch(su, b.id);
    expect((await getPitch(su, b.id))).toMatchObject({ thank_you_status: "skipped", thank_you_error: "Queued thank-you cancelled when this enquiry was moved to Trash." });
    const sent: EmailMessage[] = [];
    await processThankYous(10, { mail: ok(sent), flags: live });
    expect(sent).toHaveLength(0);
    expect((await getPitch(su, a.id))!.thank_you_status).toBe("unknown");
  });
});
