"use server";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { HttpError } from "@/server/http";
import { requirePageAdmin } from "@/server/page-auth";
import { saveBillingSettings } from "@/server/billing-settings";

export type BillingState = { error?: string; saved?: number };
const s = (fd: FormData, k: string) => String(fd.get(k) ?? "");

export async function saveBillingAction(_p: BillingState, fd: FormData): Promise<BillingState> {
  const me = await requirePageAdmin(["SUPER_ADMIN"]);
  const h = await headers();
  try {
    await saveBillingSettings(me, {
      studyingPrice: s(fd, "studyingPrice"), passedUnderOnePrice: s(fd, "passedUnderOnePrice"), passedOverOnePrice: s(fd, "passedOverOnePrice"), corporatePrice: s(fd, "corporatePrice"),
      gatewayEnabled: fd.get("gatewayEnabled") === "on", gatewayPercent: s(fd, "gatewayPercent"), gstEnabled: fd.get("gstEnabled") === "on", gstin: s(fd, "gstin"), gstRate: s(fd, "gstRate"),
      legalName: s(fd, "legalName"), address: s(fd, "address"), receiptGstin: s(fd, "receiptGstin"), contactEmail: s(fd, "contactEmail"),
    }, { ip: h.get("x-forwarded-for")?.split(",")[0]?.trim(), userAgent: h.get("user-agent") });
  } catch (e) {
    if (e instanceof HttpError) return { error: e.publicMessage };
    throw e;
  }
  revalidatePath("/billing-settings");
  return { saved: Date.now() };
}
