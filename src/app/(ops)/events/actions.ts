"use server";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { logError } from "@/lib/log";
import { noticeQuery } from "@/lib/notices";
import { archiveEvent, createEvent, purgeTrash, removeRegistration, restoreEvent, retryZoomRegistration, setRegistrationOpen, trashEvent, unarchiveEvent, updateEvent, withdrawWhatsapp } from "@/server/events";
import { addParticipant, searchStudents, type StudentChoice } from "@/server/participants";
import { HttpError } from "@/server/http";
import { notifyNewEpisode } from "@/server/push";
import { eventInputFromForm } from "./form-data";
import { requirePageAdmin } from "@/server/page-auth";

export type EventFormState = { errors?: Record<string, string>; values?: Record<string, string> };
export type SimpleState = { error?: string; ok?: string };

async function meta() {
  const h = await headers();
  return { ip: h.get("x-forwarded-for")?.split(",")[0]?.trim(), userAgent: h.get("user-agent") };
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
  const { values, input } = eventInputFromForm(fd, false);
  let episode: number;
  let id: number;
  try {
    ({ id, episode_number: episode } = await createEvent(input, me, await meta()));
  } catch (e) {
    return fail(e, values);
  }
  // The new-episode announcement (never for silent or test events). A push problem must not undo or hide the saved event.
  await notifyNewEpisode(id).catch((e) => logError("push.new_episode", e));
  revalidatePath("/events", "layout");
  redirect(`/events?${noticeQuery("created", episode)}`);
}

export async function updateEventAction(id: number, _p: EventFormState, fd: FormData): Promise<EventFormState> {
  const me = await requirePageAdmin(["SUPER_ADMIN"]);
  const { values, input } = eventInputFromForm(fd, true);
  let done: { episode_number: number; past: boolean };
  try {
    done = await updateEvent(id, input, me, await meta());
  } catch (e) {
    return fail(e, values);
  }
  revalidatePath("/events", "layout");
  // A finished event goes back to Past events, an upcoming one to the dashboard, each with a confirmation.
  redirect(`${done.past ? "/events/past" : "/events"}?${noticeQuery("saved", done.episode_number)}`);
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
  let episode: number | null = null;
  const r = await run(async (me, m) => { episode = (await archiveEvent(id, String(fd.get("confirmation") ?? ""), me, m)).episode_number; });
  if (r.ok) redirect(`/events/archived?${noticeQuery("archived", episode)}`);
  return r;
}
export async function trashAction(id: number, fingerprint: string, _p: SimpleState, fd: FormData): Promise<SimpleState> {
  let episode: number | null = null;
  const r = await run(async (me, m) => { episode = (await trashEvent(id, { confirmation: String(fd.get("confirmation") ?? ""), fingerprint }, me, m)).episode.episode_number; });
  if (r.ok) redirect(`/events/trash?${noticeQuery("trashed", episode)}`);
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
