"use server";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { allowAccess, extendTerm, recordRenewal, suspendWithReason } from "@/server/chapter-renewals";
import { HttpError } from "@/server/http";
import { requirePageAdmin } from "@/server/page-auth";

export type RenewalState = { error?: string };
const s = (fd: FormData, k: string) => String(fd.get(k) ?? "");
async function meta() {
  const h = await headers();
  return { ip: h.get("x-forwarded-for")?.split(",")[0]?.trim(), userAgent: h.get("user-agent") };
}
async function run(done: string | ((r: unknown) => string), fn: () => Promise<unknown>): Promise<RenewalState> {
  let r: unknown;
  try {
    r = await fn();
  } catch (e) {
    if (e instanceof HttpError) return { error: e.publicMessage };
    throw e;
  }
  revalidatePath("/chapter-renewals");
  redirect(`/chapter-renewals?status=all&done=${typeof done === "string" ? done : done(r)}`);
}

export async function recordRenewalAction(id: string, _p: RenewalState, fd: FormData): Promise<RenewalState> {
  const me = await requirePageAdmin(["SUPER_ADMIN"]);
  return run((r) => ((r as { status: string }).status === "PENDING" ? "pending" : "renewed"), async () => recordRenewal(me, id, { termStart: s(fd, "termStart"), seats: s(fd, "seats"), amountReceived: s(fd, "amountReceived"), paidOn: s(fd, "paidOn"), reference: s(fd, "reference"), note: s(fd, "note") }, await meta()));
}
export async function extendTermAction(id: string, _p: RenewalState, fd: FormData): Promise<RenewalState> {
  const me = await requirePageAdmin(["SUPER_ADMIN"]);
  return run("extended", async () => extendTerm(me, id, { newEnd: s(fd, "newEnd"), reason: s(fd, "reason") }, await meta()));
}
export async function allowAccessAction(id: string, _p: RenewalState, fd: FormData): Promise<RenewalState> {
  const me = await requirePageAdmin(["SUPER_ADMIN"]);
  return run("allowed", async () => allowAccess(me, id, { until: s(fd, "until"), reason: s(fd, "reason") }, await meta()));
}
export async function suspendAction(id: string, _p: RenewalState, fd: FormData): Promise<RenewalState> {
  const me = await requirePageAdmin(["SUPER_ADMIN"]);
  return run("suspended", async () => suspendWithReason(me, id, { reason: s(fd, "reason") }, await meta()));
}
