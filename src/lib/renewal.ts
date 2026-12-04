// Student renewal rules (boards 94, 95; DC-160 to DC-165). Pure logic on India calendar dates written YYYY-MM-DD.
// TODO(QUESTION) OQ-170 to OQ-173 DC-191: the year options (OQ-112 proposal), the wording for the last day, the Rs rounding of the gateway charge and the master's price while a claim is under review are proposals, kept here in one place.
import { addDays, GRACE_DAYS, termEnd } from "@/lib/chapter";

/** Prices in rupees from Billing settings (DC-163: one global rate card). Never a literal in the app. */
export type RateCard = { studying: number; passedUnderOne: number; passedOverOne: number; gatewayPercent: number };
export type MastersStatus = "NONE" | "UNDER_REVIEW" | "APPROVED" | "NOT_APPROVED";
export type Tier = "STUDYING" | "UNDER_1Y" | "OVER_1Y" | "MASTERS";

/** The tier comes from the passing-out year on the profile and the day of renewal (DC-165): a year after this calendar year is studying, this year or the one before is under 1 year, earlier is over 1 year. A master's claim under review or approved prices Rs 1000 (DC-161). */
export function priceTier(i: { passOutYear: number; today: string; masters?: MastersStatus }): Tier {
  if (i.masters === "UNDER_REVIEW" || i.masters === "APPROVED") return "MASTERS";
  const year = Number(i.today.slice(0, 4));
  if (i.passOutYear > year) return "STUDYING";
  return i.passOutYear >= year - 1 ? "UNDER_1Y" : "OVER_1Y";
}

export const gatewayCharge = (price: number, percent: number) => Math.round(price * percent) / 100;

export function renewalQuote(i: { passOutYear: number; today: string; masters?: MastersStatus; card: RateCard }) {
  const tier = priceTier(i);
  const price = tier === "OVER_1Y" ? i.card.passedOverOne : tier === "UNDER_1Y" ? i.card.passedUnderOne : i.card.studying;
  const charge = gatewayCharge(price, i.card.gatewayPercent);
  return { tier, price, gatewayCharge: charge, total: Math.round((price + charge) * 100) / 100 };
}

/** A master's claim must be approved before the student can pay (DC-161). */
export const canContinueToPayment = (i: { masters: MastersStatus; claimed?: boolean }) => !i.claimed || i.masters === "APPROVED";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const long = (d: string) => `${Number(d.slice(8, 10))} ${MONTHS[Number(d.slice(5, 7)) - 1]} ${d.slice(0, 4)}`;
const DAY = 86_400_000;
const daysBetween = (a: string, b: string) => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / DAY);

/** 52 weeks from the joining date; due the day after the last day; the next term is another 52 weeks (DC-069). */
export function renewalDates(joinedOn: string) {
  const lastDay = termEnd(joinedOn);
  const due = addDays(lastDay, 1);
  return { lastDay, due, newStart: due, newLastDay: termEnd(due) };
}

export const REMINDER_DAYS = [30, 14, 7, 1, 0] as const; // DC-011: emails and the Home banner

/** The Home banner (board 94): from 30 days before the last day. Blue to 2 days; amber on the day before and on the last day. */
export function renewalBanner(lastDay: string, today: string): { tone: "info" | "warn"; title: string; body: string } | null {
  const left = daysBetween(today, lastDay);
  if (left < 0 || left > 30) return null;
  if (left === 0) return { tone: "warn", title: "Your membership ends today", body: "Renew today to keep your access." };
  if (left === 1) return { tone: "warn", title: "Your membership ends tomorrow", body: "Renew today to keep your access." };
  return { tone: "info", title: `Your membership renews on ${long(addDays(lastDay, 1))}`, body: `${left} days left. Renew any time before then.` };
}

export type TermState = { kind: "active"; daysLeft: number } | { kind: "grace"; daysLeft: number } | { kind: "ended" };

/** Inside the term; then 7 days of grace after the last day (D-C); then ended (board 95). */
export function termState(lastDay: string, today: string): TermState {
  const left = daysBetween(today, lastDay);
  if (left >= 0) return { kind: "active", daysLeft: left };
  const graceLeft = GRACE_DAYS + left;
  return graceLeft >= 0 ? { kind: "grace", daysLeft: graceLeft } : { kind: "ended" };
}

const YEARS = ["1st year", "2nd year", "3rd year", "4th year"] as const;
/** OQ-112 proposal: the years after the one at joining up to the 4th, then Passed out (board 94). */
export function yearOptions(i: { yearAtJoining: string }): string[] {
  const at = YEARS.indexOf(i.yearAtJoining as (typeof YEARS)[number]);
  return [...YEARS.slice(at < 0 ? YEARS.length : at + 1), "Passed out"];
}

