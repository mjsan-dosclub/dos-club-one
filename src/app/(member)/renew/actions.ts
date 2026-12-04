"use server";
import { revalidatePath } from "next/cache";
import { requireMember } from "@/server/member-auth";
import { HttpError } from "@/server/http";
import { beginRenewal, submitMastersClaim, withdrawMastersClaim } from "@/server/renewal-claim";
import { renewalStatus } from "@/server/renewal";

export type ClaimState = { error?: string; ok?: boolean };

export async function sendIdCardAction(_p: ClaimState, fd: FormData): Promise<ClaimState> {
  const me = await requireMember();
  const f = fd.get("idCard");
  const file = f instanceof File && f.size > 0 ? { name: f.name, mime: f.type, bytes: new Uint8Array(await f.arrayBuffer()) } : null;
  try {
    await submitMastersClaim(me.memberId, { degreeLevel: fd.get("degreeLevel"), file });
  } catch (e) {
    if (e instanceof HttpError) return { error: e.publicMessage };
    throw e;
  }
  revalidatePath("/renew");
  return { ok: true };
}

export async function withdrawClaimAction(): Promise<void> {
  const me = await requireMember();
  await withdrawMastersClaim(me.memberId);
  revalidatePath("/renew");
}

/** Continue to payment: makes the waiting renewal and returns the payment page address to open in a new tab. */
export async function continueToPaymentAction(yearOfStudy: string): Promise<{ id?: string; url?: string; error?: string }> {
  const me = await requireMember();
  try {
    return await beginRenewal(me.memberId, yearOfStudy);
  } catch (e) {
    if (e instanceof HttpError) return { error: e.publicMessage };
    throw e;
  }
}

/** What the waiting card polls (the member's own renewal only). */
export async function renewalStatusAction(id: string): Promise<{ status?: string; renewedUntil?: string | null }> {
  const me = await requireMember();
  try {
    return await renewalStatus(me.memberId, id);
  } catch (e) {
    if (e instanceof HttpError) return {};
    throw e;
  }
}
