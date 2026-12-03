"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { HttpError } from "@/server/http";
import { requireMember } from "@/server/member-auth";
import { saveZing, setAlert, setFollow, toggleSave } from "@/server/zing";
import { cancelRequest, decideRequest, removeConnection, reportRequest, sendRequest } from "@/server/team";

export type FormState = { error?: string; saved?: boolean };
const fail = (e: unknown): FormState => {
  if (e instanceof HttpError) return { error: e.message };
  throw e;
};

export async function saveZingAction(_: FormState, fd: FormData): Promise<FormState> {
  const me = await requireMember();
  const raw = Object.fromEntries([...fd.entries()].filter(([k]) => k !== "interestIds"));
  try {
    await saveZing(me.memberId, { ...raw, interestIds: fd.getAll("interestIds").map(String) });
  } catch (e) {
    return fail(e);
  }
  revalidatePath("/zing", "layout");
  return { saved: true };
}

export async function toggleSaveAction(id: string, on: boolean): Promise<FormState> {
  const me = await requireMember();
  try { await toggleSave(me.memberId, id, on); } catch (e) { return fail(e); }
  revalidatePath("/zing", "layout");
  return {};
}
export async function followAction(interestId: string, on: boolean): Promise<FormState> {
  const me = await requireMember();
  try { await setFollow(me.memberId, interestId, on); } catch (e) { return fail(e); }
  revalidatePath("/zing", "layout");
  return {};
}
export async function alertAction(key: string, on: boolean): Promise<FormState> {
  const me = await requireMember();
  try { await setAlert(me.memberId, key, on); } catch (e) { return fail(e); }
  revalidatePath("/zing/saved");
  return {};
}

export async function requestAction(hackathonId: string, token: string): Promise<FormState> {
  const me = await requireMember();
  try { await sendRequest(me.memberId, hackathonId, token); } catch (e) { return fail(e); }
  redirect("/zing/connect?sent=1");
}
export async function decideAction(id: string, action: "accept" | "decline" | "block"): Promise<FormState> {
  const me = await requireMember();
  try { await decideRequest(me.memberId, id, action); } catch (e) { return fail(e); }
  revalidatePath("/zing/connect");
  return {};
}
export async function cancelAction(id: string): Promise<FormState> {
  const me = await requireMember();
  try { await cancelRequest(me.memberId, id); } catch (e) { return fail(e); }
  revalidatePath("/zing/connect");
  return {};
}
export async function removeAction(id: string): Promise<FormState> {
  const me = await requireMember();
  try { await removeConnection(me.memberId, id); } catch (e) { return fail(e); }
  revalidatePath("/zing/connect");
  return {};
}
export async function reportAction(_: FormState, fd: FormData): Promise<FormState> {
  const me = await requireMember();
  try { await reportRequest(me.memberId, { requestId: fd.get("requestId"), reason: fd.get("reason") }); } catch (e) { return fail(e); }
  revalidatePath("/zing/connect");
  return { saved: true };
}
