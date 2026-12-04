import Link from "next/link";
import { redirect } from "next/navigation";
import { requireMember } from "@/server/member-auth";
import { renewalView, type RenewalState } from "@/server/renewal-view";
import { RenewClient } from "./renew-client";

export const metadata = { title: { absolute: "Renew your membership · DOS Club One" } };

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const long = (d: string) => `${Number(d.slice(8, 10))} ${MONTHS[Number(d.slice(5, 7)) - 1]} ${d.slice(0, 4)}`;
const short = (d: string) => `${Number(d.slice(8, 10))} ${MONTHS[Number(d.slice(5, 7)) - 1]}`;
const addDay = (d: string, n: number) => new Date(Date.parse(`${d}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);

// Boards 94 and 95: the renewal page, and the cards for when access has stopped.
export default async function RenewPage() {
  const me = await requireMember();
  const v = await renewalView(me.memberId);
  if (v.state === "not_for_you") redirect("/home");
  const state: RenewalState = v.state;
  return (
    <>
      <h1 className="m-h1-lg">Renew your membership</h1>
      <p className="one-muted rn-sub">Keep your sessions, certificates, Skills and Passport for another 52 weeks.</p>
      {state === "renewed" && v.renewedUntil && (
        <div className="rn-state rn-state-first">
          <div className="one-eyebrow">Renewed</div>
          <div className="rn-state-title rn-ok">You are renewed until {long(v.renewedUntil)}</div>
          <div className="rn-state-text">Nothing to pay now.</div>
          <div className="rn-state-btns"><Link className="one-btn rn-btn" href="/home">Go to Home</Link></div>
        </div>
      )}
      {state === "grace" && v.term?.kind === "grace" && v.lastDay && (
        <div className="rn-state rn-state-first">
          <div className="one-eyebrow">Grace period</div>
          <div className="rn-state-title">Your membership ended on {short(addDay(v.lastDay, 1))}. {v.term.daysLeft} day{v.term.daysLeft === 1 ? "" : "s"} of access left</div>
          <div className="rn-state-text">You can keep attending until {short(addDay(v.lastDay, 7))}. Renew now to continue without a break.</div>
          <div className="rn-state-btns"><a className="one-btn rn-btn" href="#renew-form">Renew now</a><Link className="one-btn one-btn-ghost rn-btn" href="/passport">View my passport</Link></div>
        </div>
      )}
      {state === "seat_not_kept" && (
        <div className="rn-state rn-state-first">
          <div className="one-eyebrow">Seat not kept</div>
          <div className="rn-state-title">Your account shows as expired</div>
          <div className="rn-state-text">Your college did not keep your seat at renewal. Your certificates and Passport are safe. Renew on your own to continue.</div>
          <div className="rn-state-btns"><a className="one-btn rn-btn" href="#renew-form">Renew now</a><Link className="one-btn one-btn-ghost rn-btn" href="/passport">View my passport</Link></div>
        </div>
      )}
      {state === "ended" && (
        <div className="rn-state rn-state-first">
          <div className="one-eyebrow">Membership ended</div>
          <div className="rn-state-title">Your membership has ended</div>
          <div className="rn-state-text">Your passport and certificates are safe and downloadable. New sessions need a renewal.</div>
          <div className="rn-state-btns"><a className="one-btn rn-btn" href="#renew-form">Renew now</a><Link className="one-btn one-btn-ghost rn-btn" href="/passport">View my passport</Link></div>
        </div>
      )}
      {state !== "renewed" && v.quote && v.due && v.newLastDay && v.joinedOn && (
        <RenewClient
          view={{ joinedOn: v.joinedOn, due: v.due, newLastDay: v.newLastDay, passOutYear: v.passOutYear!, yearOfStudy: v.yearOfStudy, yearOptions: v.yearOptions, claim: v.claim, quote: v.quote, canPay: v.canPay, lastDay: v.lastDay! }}
        />
      )}
    </>
  );
}
