"use server";
import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { BANNER_COOKIE } from "@/lib/college-banner";
import { todayInIndia } from "@/lib/chapter";
import { requireCollegeAdmin } from "@/server/page-auth";

/** "Dismiss for today": remembers today's India date in a cookie (no personal data); tomorrow the banner is back. Only the 30 and 7 day banners can be dismissed (checked again where the banner is drawn). */
export async function dismissBannerAction() {
  await requireCollegeAdmin();
  (await cookies()).set(BANNER_COOKIE, todayInIndia(), { path: "/college", maxAge: 60 * 60 * 24, sameSite: "lax", httpOnly: true, secure: process.env.NODE_ENV === "production" });
  revalidatePath("/college", "layout");
}
