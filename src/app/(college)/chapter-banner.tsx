import Link from "next/link";
import { cookies } from "next/headers";
import { BANNER_COOKIE, chapterBanner } from "@/lib/college-banner";
import { todayInIndia } from "@/lib/chapter";
import type { SessionAdmin } from "@/server/auth/session";
import { HttpError } from "@/server/http";
import { scope } from "@/server/seats";
import { dismissBannerAction } from "./banner-actions";

// Board 93: the chapter end banner, above the page title on every College page.
export async function ChapterBanner({ admin }: { admin: SessionAdmin }) {
  let endsOn: string;
  try {
    endsOn = (await scope(admin, { readOnly: true })).endsOn.toISOString().slice(0, 10);
  } catch (e) {
    if (e instanceof HttpError) return null; // no chapter linked: the pages show their own error
    throw e;
  }
  const today = todayInIndia();
  const b = chapterBanner(endsOn, today);
  if (!b) return null;
  if (b.dismissible && (await cookies()).get(BANNER_COOKIE)?.value === today) return null;
  return (
    <div className="cb">
      <div className={`one-notice${b.tone === "danger" ? " one-notice-danger" : b.tone === "warn" ? " one-notice-warn" : ""}`} role={b.tone === "info" ? "status" : "alert"}>
        <div className="one-notice-icon" aria-hidden="true">{b.tone === "info" ? "i" : "!"}</div>
        <div><b>{b.title}</b><span>{b.body}</span></div>
      </div>
      {b.dismissible && (
        <div className="cb-act">
          {b.openSubscription && <Link className="one-btn" href="/college/subscription">Open Subscription</Link>}
          <form action={dismissBannerAction}><button className="one-btn one-btn-ghost" type="submit">Dismiss for today</button></form>
        </div>
      )}
    </div>
  );
}
