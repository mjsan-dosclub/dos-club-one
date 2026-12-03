import { describe, it, expect, beforeEach } from "vitest";
import { db } from "@/lib/db";
import { makeAdmin, resetData } from "../helpers";
import { archiveEvent, createEvent, getEvent, getEventDetails, listSpeakerChoices, listEvents, listTrash, purgeTrash, removeRegistration, restoreEvent, roster, setRegistrationOpen, trashEvent, trashPreview, rosterCsv, unarchiveEvent, updateEvent, withdrawWhatsapp, dashboardOverview } from "@/server/events";
import { eventSchema } from "@/lib/validation/event";
import { HttpError } from "@/server/http";
import type { SessionAdmin } from "@/server/auth/session";

const asSession = (a: { id: string; email: string; name: string; role: SessionAdmin["role"] }): SessionAdmin => ({ id: a.id, email: a.email, name: a.name, role: a.role, totpEnabled: true, canExport: false });
const NOW = Date.parse("2026-12-02T10:00:00+05:30"); // a Wednesday
const form = (o: Record<string, unknown> = {}) => ({ episode_number: "21", title: "Open Source Friday 21", certificate_title: "Docs as Code", event_mode: "Online", zoom_meeting_id: "", event_date: "2026-12-04", event_time: "7:00 PM - 8:00 PM", presenter_name: "Asha Rao", presenter_designation: "Engineer", is_test: false, is_silent: false, is_registration_open: true, ...o });

let su: SessionAdmin;
beforeEach(async () => {
  await resetData();
  for (const m of [db.osfEpisodeTrash, db.osfAttendanceOverrides, db.osfAttendanceParticipants, db.osfAttendanceSyncs, db.osfZoomRegistrationJobs, db.osfEpisodeRegistrations, db.osfInviteCampaigns, db.osfEpisodeSpeakers, db.osfStudents, db.osfEpisodes]) await (m as unknown as { deleteMany: () => Promise<unknown> }).deleteMany();
  su = asSession((await makeAdmin("SUPER_ADMIN")).admin);
});

async function student(n: number, over: Record<string, unknown> = {}) {
  return db.osfStudents.create({ data: { email: `s${n}@example.test`, whatsapp_number: `+9190000${String(n).padStart(5, "0")}`, full_name: `Student ${n}`, college: "Sample College", department: "CSE", year_of_study: "3rd Year", is_dos_club_member: "No", ...over } });
}
const register = (episode_id: number, student_id: number, over: Record<string, unknown> = {}) => db.osfEpisodeRegistrations.create({ data: { episode_id, student_id, ...over } });

describe("event form rules (OSF AdminEpisodeForm)", () => {
  it("EVT10 the form is accepted as OSF draws it and blanks become empty", () => {
    const r = eventSchema.safeParse(form({ presenter_photo_url: "", meta_description: " ", zoom_meeting_id: "12345678901" }));
    expect(r.success).toBe(true);
    if (r.success) expect(r.data).toMatchObject({ episode_number: 21, zoom_meeting_id: "12345678901", presenter_photo_url: null, meta_description: null });
  });
  it("EVT32 the certificate title is required and at most 60 characters (scenarios doc J05)", async () => {
    const err = (o: Record<string, unknown>) => { const r = eventSchema.safeParse(form(o)); return r.success ? [] : r.error.issues.map((i) => i.message); };
    expect(err({ certificate_title: "" })).toContain("Certificate title is required");
    expect(err({ certificate_title: "   " })).toContain("Certificate title is required");
    expect(err({ certificate_title: "x".repeat(61) })).toContain("Certificate title must be 60 characters or fewer.");
    expect(err({ certificate_title: "x".repeat(60) })).toEqual([]);
    const { id } = await createEvent(form({ certificate_title: "  Building a Scalable Backend  " }), su);
    expect((await getEvent(id, su))!.certificate_title).toBe("Building a Scalable Backend");
    await updateEvent(id, form({ certificate_title: "Scalable Backends" }), su, {}, NOW);
    expect((await getEvent(id, su))!.certificate_title).toBe("Scalable Backends");
    await expect(createEvent(form({ episode_number: "99", certificate_title: "" }), su)).rejects.toThrow();
  });
  it("EVT11 required fields, schedule and links are checked with the OSF messages", () => {
    const err = (o: Record<string, unknown>) => { const r = eventSchema.safeParse(form(o)); return r.success ? [] : r.error.issues.map((i) => i.message); };
    expect(err({ title: "" })).toContain("Title is required");
    expect(err({ presenter_name: " " })).toContain("Presenter Name is required");
    expect(err({ episode_number: "" })).toEqual(expect.arrayContaining([expect.stringContaining("Episode Number")]));
    expect(err({ event_time: "8:00 PM - 7:00 PM" })).toContain("Use a valid event date and a same-day time range with end time after start time (IST).");
    expect(err({ zoom_meeting_id: "123" })).toContain("Enter a Zoom Meeting ID containing 9–11 digits (without spaces).");
    expect(err({ event_mode: "Offline", zoom_meeting_id: "12345678901" })).toContain("Zoom meetings can only be linked to online episodes.");
    expect(err({ cover_photo_url: "javascript:alert(1)" })).toContain("Use a picture from the upload, or a link starting with https://");
  });
});

describe("create, edit and rules", () => {
  it("EVT12 a Super Admin creates an event; the number must be new; others are refused", async () => {
    const { id } = await createEvent(form(), su);
    const e = await getEvent(id, su);
    expect(e).toMatchObject({ episode_number: 21, event_date: "2026-12-04", is_test: false, registration_count: 0 });
    await expect(createEvent(form(), su)).rejects.toMatchObject({ status: 409 });
    const admin = asSession((await makeAdmin("ADMIN")).admin);
    await expect(createEvent(form({ episode_number: "22" }), admin)).rejects.toMatchObject({ status: 403 });
    await expect(getEvent(id, admin)).rejects.toBeInstanceOf(HttpError);
    expect(await db.auditLog.count({ where: { action: "event.create" } })).toBe(1);
  });
  it("EVT13 an upcoming event can be rescheduled; a started real event cannot", async () => {
    const { id } = await createEvent(form(), su);
    await updateEvent(id, form({ event_time: "6:00 PM - 7:00 PM" }), su, {}, NOW);
    expect((await getEvent(id, su))!.event_time).toBe("6:00 PM - 7:00 PM");
    const after = Date.parse("2026-12-04T19:30:00+05:30");
    await expect(updateEvent(id, form({ event_time: "8:00 PM - 9:00 PM" }), su, {}, after)).rejects.toMatchObject({ status: 409 });
  });
  it("EVT14 the episode number is fixed once students have registered, and a test flag cannot change", async () => {
    const { id } = await createEvent(form(), su);
    await updateEvent(id, form({ episode_number: "30" }), su, {}, NOW);
    await register(id, (await student(1)).id);
    await expect(updateEvent(id, form({ episode_number: "31" }), su, {}, NOW)).rejects.toMatchObject({ status: 409 });
    await expect(updateEvent(id, form({ episode_number: "30", is_test: true }), su, {}, NOW)).rejects.toMatchObject({ status: 409 });
  });
  it("EVT15 a Zoom meeting cannot change after registrations; archived events cannot be edited", async () => {
    const { id } = await createEvent(form({ zoom_meeting_id: "12345678901" }), su);
    await register(id, (await student(1)).id);
    await expect(updateEvent(id, form({ zoom_meeting_id: "98765432101" }), su, {}, NOW)).rejects.toMatchObject({ status: 409 });
    await updateEvent(id, form({ zoom_meeting_id: "12345678901", title: "Renamed" }), su, {}, NOW);
    await archiveEvent(id, "ARCHIVE EPISODE 21", su, {}, Date.parse("2026-12-05T10:00:00+05:30"));
    await expect(updateEvent(id, form({ zoom_meeting_id: "12345678901" }), su, {}, NOW)).rejects.toMatchObject({ status: 409 });
  });
  it("EVT16 closing registration is remembered, and not allowed on archived events", async () => {
    const { id } = await createEvent(form(), su);
    await setRegistrationOpen(id, false, su);
    expect((await getEvent(id, su))!.is_registration_open).toBe(false);
    await archiveEvent(id, "ARCHIVE EPISODE 21", su, {}, Date.parse("2026-12-05T10:00:00+05:30"));
    await expect(setRegistrationOpen(id, true, su)).rejects.toMatchObject({ status: 404 });
  });
});

async function speaker(name: string, over: Record<string, unknown> = {}) {
  return db.osfSpeakers.create({ data: { name, honorific: "Ms", designation: "Engineer", company: "Example Co", photo_url: "https://example.test/p.jpg", ...over } });
}

describe("speakers, website details and lounge on the event form (OSF AdminEpisodeForm)", () => {
  beforeEach(async () => {
    for (const m of [db.osfEpisodeSpeakers, db.osfSpeakers, db.osfDomains]) await (m as unknown as { deleteMany: () => Promise<unknown> }).deleteMany();
    await db.osfDomains.create({ data: { key: "cloud_computing", label: "Cloud computing" } });
  });
  it("EVT25 speakers are saved in order, the lead sets the presenter, and the list can be changed", async () => {
    const a = await speaker("Asha Rao"), b = await speaker("Ravi K", { honorific: null, designation: "Architect", company: null, photo_url: null });
    const { id } = await createEvent(form({ presenter_name: "", speaker_ids: [b.id, a.id] }), su);
    const d = (await getEventDetails(id, su))!;
    expect(d.speaker_ids).toEqual([b.id, a.id]);
    expect(d).toMatchObject({ presenter_name: "Ravi K & Ms Asha Rao", presenter_designation: "Architect" });
    await updateEvent(id, form({ presenter_name: "x", speaker_ids: [a.id] }), su, {}, NOW);
    const d2 = (await getEventDetails(id, su))!;
    expect(d2.speaker_ids).toEqual([a.id]);
    expect(d2).toMatchObject({ presenter_name: "Ms Asha Rao", presenter_designation: "Engineer, Example Co", presenter_photo_url: "https://example.test/p.jpg" });
    await updateEvent(id, form({ presenter_name: "Guest" }), su, {}, NOW); // list not sent: unchanged
    expect((await getEventDetails(id, su))!.speaker_ids).toEqual([a.id]);
    expect((await listSpeakerChoices(su)).map((s) => s.name)).toEqual(["Asha Rao", "Ravi K"]);
  });
  it("EVT26 speaker rules: up to 8 different, all must exist; a presenter name is needed when no speaker is chosen", async () => {
    const a = await speaker("Asha Rao");
    await expect(createEvent(form({ speaker_ids: [a.id, a.id] }), su)).rejects.toThrow();
    await expect(createEvent(form({ speaker_ids: [999999] }), su)).rejects.toMatchObject({ status: 400 });
    const many = await Promise.all(Array.from({ length: 9 }, (_, i) => speaker(`S${i}`)));
    await expect(createEvent(form({ speaker_ids: many.map((x) => x.id) }), su)).rejects.toThrow();
    expect(eventSchema.safeParse(form({ presenter_name: "", speaker_ids: [] })).success).toBe(false);
    expect(eventSchema.safeParse(form({ presenter_name: "", speaker_ids: [a.id] })).success).toBe(true);
  });
  it("EVT27 domain, short blurb and agenda follow OSF's limits", async () => {
    const { id } = await createEvent(form({ domain: "cloud_computing", short_blurb: "One line", agenda: [" Intro ", "", "Demo"] }), su);
    expect(await getEventDetails(id, su)).toMatchObject({ domain: "cloud_computing", short_blurb: "One line", agenda: ["Intro", "Demo"] });
    await expect(createEvent(form({ episode_number: "50", domain: "nope" }), su)).rejects.toMatchObject({ status: 400 });
    const bad = (o: Record<string, unknown>) => eventSchema.safeParse(form(o)).success;
    expect(bad({ short_blurb: "x".repeat(201) })).toBe(false);
    expect(bad({ agenda: Array.from({ length: 13 }, (_, i) => `p${i}`) })).toBe(false);
    expect(bad({ agenda: ["y".repeat(201)] })).toBe(false);
  });
  it("EVT28 recap, lounge notes, recording link and materials follow OSF's limits", async () => {
    const ok = { recap: "What happened", lounge_notes: "Notes", recording_url: "https://youtu.be/abc", materials: [{ title: "Slides", url: "https://drive.example.test/s" }, { title: "", url: "" }] };
    const { id } = await createEvent(form(ok), su);
    expect(await getEventDetails(id, su)).toMatchObject({ recap: "What happened", lounge_notes: "Notes", recording_url: "https://youtu.be/abc", materials: [{ title: "Slides", url: "https://drive.example.test/s" }] });
    const bad = (o: Record<string, unknown>) => eventSchema.safeParse(form(o)).success;
    expect(bad({ recording_url: "http://insecure.test/x" })).toBe(false);
    expect(bad({ recap: "r".repeat(4001) })).toBe(false);
    expect(bad({ lounge_notes: "n".repeat(20001) })).toBe(false);
    expect(bad({ materials: [{ title: "", url: "https://a.test" }] })).toBe(false);
    expect(bad({ materials: [{ title: "T", url: "" }] })).toBe(false);
    expect(bad({ materials: [{ title: "T", url: "javascript:x" }] })).toBe(false);
    expect(bad({ materials: Array.from({ length: 21 }, (_, i) => ({ title: `t${i}`, url: "https://a.test" })) })).toBe(false);
  });
});

describe("event pictures on the form (DC-038)", () => {
  it("EVT29 a picture is kept when the form does not send it, replaced by a new https link, cleared by an empty value; an uploaded picture (base64, as OSF) is accepted, SVG is not", async () => {
    const legacy = "data:image/png;base64,AAAA";
    const { id } = await createEvent(form(), su);
    await db.osfEpisodes.update({ where: { id }, data: { cover_photo_url: legacy, presenter_photo_url: "https://old.example.test/p.jpg" } });
    await updateEvent(id, form({ title: "Edited" }), su, {}, NOW); // pictures not sent: untouched
    expect(await db.osfEpisodes.findUniqueOrThrow({ where: { id } })).toMatchObject({ cover_photo_url: legacy, presenter_photo_url: "https://old.example.test/p.jpg" });
    await updateEvent(id, form({ cover_photo_url: "https://proj.supabase.co/storage/v1/object/public/event-media/events/cover-1.webp", presenter_photo_url: "" }), su, {}, NOW);
    expect(await db.osfEpisodes.findUniqueOrThrow({ where: { id } })).toMatchObject({ cover_photo_url: "https://proj.supabase.co/storage/v1/object/public/event-media/events/cover-1.webp", presenter_photo_url: null });
    expect(eventSchema.safeParse(form({ cover_photo_url: legacy })).success).toBe(true); // DC-116: the OSF way
    expect(eventSchema.safeParse(form({ cover_photo_url: "data:image/svg+xml;base64,AAAA" })).success).toBe(false);
    expect(eventSchema.safeParse(form({ cover_photo_url: "http://insecure.test/a.png" })).success).toBe(false);
  });
});

describe("rich text description (DC-037)", () => {
  it("EVT24 the description is cleaned before it is kept; the meta description stays plain", async () => {
    const { id } = await createEvent(form({ description: '<p onclick="x()"><strong>Hello</strong></p><script>alert(1)</script>', meta_description: "<b>plain</b>" }), su);
    const row = await db.osfEpisodes.findUniqueOrThrow({ where: { id } });
    expect(row.description).toBe("<p><strong>Hello</strong></p>");
    expect(row.meta_description).toBe("<b>plain</b>"); // plain text field: shown as text, never as HTML
    const { id: id2 } = await createEvent(form({ episode_number: "40", description: "<p><br></p>" }), su);
    expect((await db.osfEpisodes.findUniqueOrThrow({ where: { id: id2 } })).description).toBeNull();
  });
});

describe("lists (Dashboard, Past events, Archived)", () => {
  it("EVT17 upcoming and past are split by the end time in IST; filters, sorting and pages work", async () => {
    await createEvent(form({ episode_number: "20", title: "Past one", event_date: "2026-11-27" }), su);
    await createEvent(form({ episode_number: "21", title: "Next Friday" }), su);
    await createEvent(form({ episode_number: "22", title: "Later", event_date: "2026-12-11", event_mode: "Offline" }), su);
    const up = await listEvents({ period: "upcoming" }, su, NOW);
    expect(up.data.map((e) => e.episode_number)).toEqual([21, 22]);
    expect((await listEvents({ period: "past" }, su, NOW)).data.map((e) => e.episode_number)).toEqual([20]);
    expect((await listEvents({ period: "upcoming", mode: "Offline" }, su, NOW)).data.map((e) => e.episode_number)).toEqual([22]);
    expect((await listEvents({ period: "upcoming", search: "later" }, su, NOW)).total).toBe(1);
    expect((await listEvents({ period: "upcoming", sort: "number_desc", page_size: "1", page: "2" }, su, NOW)).data.map((e) => e.episode_number)).toEqual([21]);
    const a = await student(1);
    const ep21 = (await listEvents({ period: "upcoming" }, su, NOW)).data[0]!;
    await register(ep21.id, a.id);
    expect((await listEvents({ period: "upcoming", sort: "registrations_desc" }, su, NOW)).data.map((e) => e.episode_number)).toEqual([21, 22]);
    expect((await listEvents({ period: "upcoming", sort: "registrations_asc" }, su, NOW)).data.map((e) => e.episode_number)).toEqual([22, 21]);
    await expect(listEvents({ period: "upcoming", from: "2026-12-10", to: "2026-12-01" }, su, NOW)).rejects.toMatchObject({ status: 400 });
    await expect(listEvents({ period: "soon" }, su, NOW)).rejects.toThrow();
  });
  it("EVT18 archive needs a finished event and the typed confirmation; unarchive returns it with registration closed", async () => {
    const { id } = await createEvent(form(), su);
    await expect(archiveEvent(id, "ARCHIVE EPISODE 21", su, {}, NOW)).rejects.toMatchObject({ status: 409 });
    const later = Date.parse("2026-12-05T10:00:00+05:30");
    await expect(archiveEvent(id, "yes", su, {}, later)).rejects.toMatchObject({ status: 400 });
    await archiveEvent(id, "ARCHIVE EPISODE 21", su, {}, later);
    expect((await listEvents({ period: "past", archive: "archived" }, su, later)).total).toBe(1);
    await unarchiveEvent(id, su);
    const e = (await getEvent(id, su))!;
    expect(e.archived_at).toBeNull();
    expect(e.is_registration_open).toBe(false);
  });
});

describe("roster", () => {
  it("EVT19 lists registrations with filters, whatsapp status and pages; withdrawal is one way", async () => {
    const { id } = await createEvent(form(), su);
    const a = await student(1, { college: "Alpha College", year_of_study: "2nd Year", is_dos_club_member: "Yes" });
    const b = await student(2, { college: "Beta College", year_of_study: "Passed Out" });
    const ra = await register(id, a.id, { whatsapp_opt_in: true, whatsapp_notice_version: "v1", whatsapp_consent_number: "+919000000001" });
    await register(id, b.id, { whatsapp_opt_in: false });
    const all = await roster(id, {}, su, NOW);
    expect(all.total).toBe(2);
    expect(all.episode.registration_count).toBe(2);
    expect((await roster(id, { whatsapp: "opted_in" }, su, NOW)).data.map((r) => r.full_name)).toEqual(["Student 1"]);
    expect((await roster(id, { whatsapp: "declined" }, su, NOW)).data.map((r) => r.full_name)).toEqual(["Student 2"]);
    expect((await roster(id, { college: "beta" }, su, NOW)).total).toBe(1);
    expect((await roster(id, { year: "2" }, su, NOW)).data[0]!.full_name).toBe("Student 1");
    expect((await roster(id, { year: "Passed Out" }, su, NOW)).data[0]!.full_name).toBe("Student 2");
    expect((await roster(id, { member: "Yes" }, su, NOW)).total).toBe(1);
    expect((await roster(id, { sort: "name_desc", page_size: "1" }, su, NOW)).data[0]!.full_name).toBe("Student 2");
    await expect(withdrawWhatsapp(id, ra.id, "no", su)).rejects.toMatchObject({ status: 400 });
    await withdrawWhatsapp(id, ra.id, "WITHDRAW WHATSAPP", su);
    expect((await roster(id, { whatsapp: "withdrawn" }, su, NOW)).total).toBe(1);
    await expect(roster(999999, {}, su, NOW)).rejects.toMatchObject({ status: 404 });
  });
  it("EVT20 a registration can be removed only while the event is deletable", async () => {
    const { id } = await createEvent(form(), su);
    const s = await student(1);
    await register(id, s.id);
    await expect(removeRegistration(id, s.id, su, {}, Date.parse("2026-12-04T19:30:00+05:30"))).rejects.toMatchObject({ status: 409 });
    await removeRegistration(id, s.id, su, {}, NOW);
    await expect(removeRegistration(id, s.id, su, {}, NOW)).rejects.toMatchObject({ status: 404 });
  });
  it("EVT21 dashboard totals count events and registrations", async () => {
    const { id } = await createEvent(form(), su);
    await register(id, (await student(1)).id);
    expect(await dashboardOverview(su)).toMatchObject({ totals: { episodes: 1, registrations: 1 } });
  });
});

describe("roster downloads", () => {
  it("EVT30 the roster CSV follows the filters and neutralises formulas; the WhatsApp list holds only current opt-ins with their consented number", async () => {
    const { id } = await createEvent(form(), su);
    const a = await student(1, { full_name: "=cmd()", college: "Alpha College" }), b = await student(2, { college: "Beta College" }), c = await student(3, { college: "Beta College" });
    await register(id, a.id, { whatsapp_opt_in: true, whatsapp_notice_version: "v1", whatsapp_consent_number: "+919000000001", whatsapp_consent_at: new Date("2026-11-20T10:00:00Z") });
    await register(id, b.id, { whatsapp_opt_in: true, whatsapp_notice_version: "v1", whatsapp_consent_number: "+919000000002", whatsapp_withdrawn_at: new Date() });
    await register(id, c.id, { whatsapp_opt_in: false });
    const all = await rosterCsv(id, {}, "roster", su);
    expect(all.split("\r\n")[0]).toBe("Full Name,Email,WhatsApp,Gender,College,Degree,Department,Year of Study,DOS Member,Topic,Registered At (IST),WhatsApp Event Consent");
    expect(all).toContain("'=cmd()");
    expect(all.trim().split("\r\n")).toHaveLength(4);
    expect((await rosterCsv(id, { college: "beta" }, "roster", su)).trim().split("\r\n")).toHaveLength(3);
    const wa = (await rosterCsv(id, {}, "whatsapp", su)).trim().split("\r\n");
    expect(wa).toHaveLength(2);
    expect(wa[1]).toContain("+919000000001");
    expect(wa[1]).toContain("This registered event only");
    expect(wa.join("")).not.toContain("+919000000002"); // withdrawn
    const admin = asSession((await makeAdmin("ADMIN")).admin);
    await expect(rosterCsv(id, {}, "roster", admin)).rejects.toMatchObject({ status: 403 });
  });
});

describe("trash", () => {
  it("EVT22 trash needs the preview fingerprint and typed words; restore returns the event closed, silent, with withdrawals kept", async () => {
    const { id } = await createEvent(form(), su);
    const s = await student(1);
    await register(id, s.id, { whatsapp_opt_in: true, whatsapp_notice_version: "v1", whatsapp_consent_number: "+919000000001" });
    const p = await trashPreview(id, su, NOW);
    expect(p.counts).toMatchObject({ episodes: 1, episode_registrations: 1 });
    await expect(trashEvent(id, { confirmation: "TRASH EPISODE 21", fingerprint: "stale" }, su, {}, NOW)).rejects.toMatchObject({ status: 409 });
    await expect(trashEvent(id, { confirmation: "TRASH", fingerprint: p.fingerprint }, su, {}, NOW)).rejects.toMatchObject({ status: 409 });
    const t = await trashEvent(id, { confirmation: "TRASH EPISODE 21", fingerprint: p.fingerprint }, su, {}, NOW);
    expect(await db.osfEpisodes.count()).toBe(0);
    expect(await db.osfEpisodeRegistrations.count()).toBe(0);
    expect((await listTrash(su)).map((r) => r.episode_number)).toEqual([21]);
    await restoreEvent(t.trash_id, su);
    const e = (await getEvent(id, su))!;
    expect(e).toMatchObject({ is_registration_open: false, is_silent: true, registration_count: 1 });
    const r = await db.osfEpisodeRegistrations.findFirstOrThrow({ where: { episode_id: id } });
    expect(r.whatsapp_withdrawn_at).not.toBeNull();
    expect(await listTrash(su)).toEqual([]);
  });
  it("EVT23 a finished real event cannot be trashed; restore refuses a number clash; purge needs the words", async () => {
    const { id } = await createEvent(form(), su);
    await expect(trashPreview(id, su, Date.parse("2026-12-05T10:00:00+05:30"))).rejects.toMatchObject({ status: 409 });
    const p = await trashPreview(id, su, NOW);
    const t = await trashEvent(id, { confirmation: "TRASH EPISODE 21", fingerprint: p.fingerprint }, su, {}, NOW);
    await createEvent(form({ title: "Another" }), su);
    await expect(restoreEvent(t.trash_id, su)).rejects.toMatchObject({ status: 409 });
    await expect(purgeTrash(t.trash_id, "please", su)).rejects.toMatchObject({ status: 400 });
    await purgeTrash(t.trash_id, "DELETE PERMANENTLY", su);
    expect(await listTrash(su)).toEqual([]);
  });
});

import { eventsCsv } from "@/server/events";
describe("events list download (DC-047)", () => {
  it("EVT31 the events CSV follows the filters and neutralises formulas", async () => {
    await createEvent(form({ episode_number: "20", title: "=SUM(A1)", event_date: "2026-11-27" }), su);
    await createEvent(form({ episode_number: "21", event_date: "2026-12-04" }), su);
    const past = await eventsCsv({ period: "past" }, su, NOW);
    expect(past.split("\r\n")[0]).toBe("Episode,Title,Presenter,Mode,Date,Time (IST),Registrations,Status,Test event,Zoom meeting ID");
    expect(past.trim().split("\r\n")).toHaveLength(2);
    expect(past).toContain("'=SUM(A1)");
    expect((await eventsCsv({ period: "upcoming" }, su, NOW)).trim().split("\r\n")).toHaveLength(2);
    expect((await eventsCsv({ period: "upcoming", search: "nothing-here" }, su, NOW)).trim().split("\r\n")).toHaveLength(1);
  });
});

import { dashboardData } from "@/server/events";
describe("dashboard (DC-050)", () => {
  it("EVT33 the dashboard lists upcoming and live events nearest first, with totals, the programme week and the newest registrations", async () => {
    const a = await createEvent(form({ episode_number: "20", title: "Past one", event_date: "2026-11-27" }), su);
    const b = await createEvent(form({ episode_number: "22", title: "Later", event_date: "2026-12-11" }), su);
    const c = await createEvent(form({ episode_number: "21", title: "Tonight", event_date: "2026-12-04" }), su);
    for (let i = 1; i <= 6; i++) await register(a.id, (await student(i)).id, { registered_at: new Date(Date.UTC(2026, 10, 20, 10, i)) });
    const live = Date.parse("2026-12-04T19:30:00+05:30");
    const d = await dashboardData(su, live);
    expect(d.upcoming.map((e) => [e.episode_number, e.live])).toEqual([[21, true], [22, false]]);
    expect(d.totals).toEqual({ episodes: 3, registrations: 6 });
    expect(d.recent).toHaveLength(5);
    expect(d.recent[0]).toMatchObject({ episode_number: 20, full_name: "Student 6" });
    expect(d.week).toBe(21);
    expect(b.id).not.toBe(c.id);
    const admin = asSession((await makeAdmin("ADMIN")).admin);
    await expect(dashboardData(admin)).rejects.toMatchObject({ status: 403 });
  });
  it("EVT34 create, save and archive hand back the episode number and whether it is past, for the confirmation", async () => {
    const created = await createEvent(form({ episode_number: "30" }), su);
    expect(created.episode_number).toBe(30);
    expect(await updateEvent(created.id, form({ episode_number: "30", title: "Renamed" }), su, {}, NOW)).toEqual({ episode_number: 30, past: false });
    const later = Date.parse("2026-12-05T10:00:00+05:30");
    expect(await archiveEvent(created.id, "ARCHIVE EPISODE 30", su, {}, later)).toEqual({ episode_number: 30 });
  });
});
