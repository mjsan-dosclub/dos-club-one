// The chapter end banner (board 93, DC-151): shown at the top of every College admin page. Pure logic on India calendar dates (YYYY-MM-DD).
// Copy is the board's. 30 days: blue, can be dismissed for today. 7 days: amber, can be dismissed for today. The last days and after the end: no dismiss.
// TODO(QUESTION) OQ-105: the board draws 30, 7 and 1 days and "ended" only. Built: blue from 30 to 8 days, amber from 7 to 2 days, "ends tomorrow" at 1 day, "ends today" on the end date (the last active day), red after it. Wording for "today" and the spacing below the banner are mine.

const DAY = 86_400_000;
const ms = (d: string) => Date.parse(`${d}T00:00:00Z`);
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const long = (d: string) => `${Number(d.slice(8, 10))} ${MONTHS[Number(d.slice(5, 7)) - 1]} ${d.slice(0, 4)}`;

export type ChapterBanner = { tone: "info" | "warn" | "danger"; title: string; body: string; dismissible: boolean; openSubscription?: boolean };

export function chapterBanner(endsOn: string, today: string): ChapterBanner | null {
  const left = Math.round((ms(endsOn) - ms(today)) / DAY);
  if (Number.isNaN(left) || left > 30) return null;
  if (left < 0) return { tone: "danger", title: "Your chapter has ended", body: "Students now see: Your college membership has ended. Contact DOS Club to renew.", dismissible: false };
  if (left === 0) return { tone: "warn", title: "Your chapter ends today", body: "Students lose access after the end date. Contact DOS Club to renew.", dismissible: false };
  if (left === 1) return { tone: "warn", title: "Your chapter ends tomorrow", body: "Students lose access after the end date. Contact DOS Club to renew.", dismissible: false };
  if (left <= 7) return { tone: "warn", title: `Your chapter ends in ${left} days`, body: `Students lose access after ${long(endsOn)}. Contact DOS Club to renew.`, dismissible: true };
  return { tone: "info", title: `Your chapter ends in ${left} days`, body: `The chapter ends on ${long(endsOn)}. Open Subscription to plan the renewal.`, dismissible: true, openSubscription: true };
}

export const BANNER_COOKIE = "college_banner_dismissed";
