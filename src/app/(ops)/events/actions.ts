"use server";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { clock12 } from "@/lib/events/time";
import { archiveEvent, createEvent, purgeTrash, removeRegistration, restoreEvent, retryZoomRegistration, setRegistrationOpen, trashEvent, unarchiveEvent, updateEvent, withdrawWhatsapp } from "@/server/events";
import { addParticipant, searchStudents, type StudentChoice } from "@/server/participants";
import { HttpError } from "@/server/http";
import { requirePageAdmin } from "@/server/page-auth";

export type EventFormState = { errors?: Record<string, string>; values?: Record<string, string> };
export type SimpleState = { error?: string; ok?: string };

async function meta() {
  const h = await headers();
  return { ip: h.get("x-forwarded-for")?.split(",")[0]?.trim(), userAgent: h.get("user-agent") };
}

const TEXT = ["episode_number", "title", "event_mode", "zoom_meeting_id", "event_date", "startTime", "endTime", "presenter_name", "presenter_designation", "meta_description", "description", "domain", "short_blurb", "recap", "lounge_notes", "recording_url"] as const;

function raw(fd: FormData, isEdit: boolean) {
  const v = Object.fromEntries(TEXT.map((k) => [k, String(fd.get(k) ?? "")]));
  const json = (k: string): unknown => { const t = fd.get(k); if (typeof t !== "string") return undefined; try { return JSON.parse(t); } catch { return undefined; } };
  const a = clock12(v.startTime!);
  const b = clock12(v.endTime!);
  return {
    values: v,
    input: {
      ...v, event_time: a && b ? `${a} - ${b}` : "",
      // Pictures are sent only when changed (the form omits them otherwise), so an old picture stays.
      ...Object.fromEntries((["presenter_photo_url", "cover_photo_url", "past_cover_photo_url"] as const).filter((k) => fd.has(k)).map((k) => [k, String(fd.get(k) ?? "")])),
      speaker_ids: json("speaker_ids"), agenda: json("agenda") ?? [], materials: json("materials") ?? [],
      is_test: fd.get("is_test") === "on", is_silent: fd.get("is_silent") === "on", is_registration_open: isEdit ? fd.get("is_registration_open") === "on" : true,
    },
  };
}

function fail(e: unknown, values: Record<string, string>): EventFormState {
  if (e instanceof z.ZodError) {
    const errors: Record<string, string> = {};
    for (const i of e.issues) {
      const k = String(i.path[0] ?? "form");
      errors[k === "event_time" ? "startTime" : k] ??= i.message;
    }
    return { errors, values };
  }
  if (e instanceof HttpError) {
    const fields = (e.details?.fields ?? {}) as Record<string, string>;
    return { errors: { ...fields, ...(Object.keys(fields).length ? {} : { form: e.publicMessage }) }, values };
  }
  throw e;
}

export async function createEventAction(_p: EventFormState, fd: FormData): Promise<EventFormState> {
  const me = await requirePageAdmin(["SUPER_ADMIN"]);
  const { values, input } = raw(fd, false);
  try {
    await createEvent(input, me, await meta());
  } catch (e) {
    return fail(e, values);
  }
  revalidatePath("/events");
  redirect("/events");
}

export async function updateEventAction(id: number, _p: EventFormState, fd: FormData): Promise<EventFormState> {
  const me = await requirePageAdmin(["SUPER_ADMIN"]);
  const { values, input } = raw(fd, true);
  try {
    await updateEvent(id, input, me, await meta());
  } catch (e) {
    return fail(e, values);
  }
  revalidatePath("/events");
  redirect("/events");
}

async function run(fn: (me: Awaited<ReturnType<typeof requirePageAdmin>>, m: Awaited<ReturnType<typeof meta>>) => Promise<string | void>): Promise<SimpleState> {
  const me = await requirePageAdmin(["SUPER_ADMIN"]);
  try {
    const ok = await fn(me, await meta());
    revalidatePath("/events", "layout");
    return { ok: ok ?? "Done." };
  } catch (e) {
    if (e instanceof HttpError) return { error: e.publicMessage };
    throw e;
  }
}

export const toggleRegistrationAction = async (id: number, open: boolean): Promise<SimpleState> => run(async (me, m) => { await setRegistrationOpen(id, open, me, m); return open ? "Registration opened." : "Registration closed."; });
export const unarchiveAction = async (id: number): Promise<SimpleState> => run(async (me, m) => { await unarchiveEvent(id, me, m); return "Event is no longer archived. Registration stays closed."; });
export const restoreAction = async (trashId: string): Promise<SimpleState> => run(async (me, m) => { const r = await restoreEvent(trashId, me, m); return `Episode ${r.episode_number} restored, closed and silent.`; });
export const withdrawAction = async (episodeId: number, registrationId: number): Promise<SimpleState> => run(async (me, m) => { await withdrawWhatsapp(episodeId, registrationId, "WITHDRAW WHATSAPP", me, m); return "WhatsApp updates stopped for this event. Registration is unchanged."; });
export const removeRegistrationAction = async (episodeId: number, studentId: number): Promise<SimpleState> => run(async (me, m) => { await removeRegistration(episodeId, studentId, me, m); return "Registration removed."; });

export async function archiveAction(id: number, _p: SimpleState, fd: FormData): Promise<SimpleState> {
  const r = await run((me, m) => archiveEvent(id, String(fd.get("confirmation") ?? ""), me, m));
  if (r.ok) redirect("/events/archived");
  return r;
}
export async function trashAction(id: number, fingerprint: string, _p: SimpleState, fd: FormData): Promise<SimpleState> {
  const r = await run(async (me, m) => { await trashEvent(id, { confirmation: String(fd.get("confirmation") ?? ""), fingerprint }, me, m); });
  if (r.ok) redirect("/events/trash");
  return r;
}
export async function purgeAction(trashId: string, _p: SimpleState, fd: FormData): Promise<SimpleState> {
  return run(async (me, m) => { await purgeTrash(trashId, String(fd.get("confirmation") ?? ""), me, m); return "Permanently deleted. It can no longer be restored."; });
}

export const retryZoomAction = async (episodeId: number, registrationId: number): Promise<SimpleState> => run(async (me, m) => retryZoomRegistration(episodeId, registrationId, me, m));

export async function searchStudentsAction(q: string, episodeId: number): Promise<{ students: StudentChoice[]; error?: string }> {
  const me = await requirePageAdmin(["SUPER_ADMIN"]);
  try {
    return { students: await searchStudents(q, episodeId, me) };
  } catch (e) {
    if (e instanceof HttpError) return { students: [], error: e.publicMessage };
    throw e;
  }
}

export async function addParticipantAction(episodeId: number, input: { student_id?: number; full_name?: string; email?: string; participant_id?: string }): Promise<SimpleState> {
  return run(async (me, m) => (await addParticipant(episodeId, input, me, m)).message);
}
