import Link from "next/link";
import { redirect } from "next/navigation";
import { billingView, type PaymentStatus } from "@/server/billing-view";
import { requireMember } from "@/server/member-auth";

export const metadata = { title: { absolute: "Billing · DOS Club One" } };

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const long = (d: string) => `${Number(d.slice(8, 10))} ${MONTHS[Number(d.slice(5, 7)) - 1]} ${d.slice(0, 4)}`;
const rs = (n: number) => `Rs ${n >= 10000 ? n.toLocaleString("en-IN") : n}`;
const STATUS: Record<PaymentStatus, [string, string]> = { PAID: ["Paid", "one-badge-ok"], CONFIRMING: ["Pending", "one-badge-warn"], NOT_PAID: ["Failed", "one-badge-danger"], CANCELLED: ["Cancelled", "one-badge-muted"] };
const PILL = { active: ["Active", "one-badge-ok"], grace: ["Grace period", "one-badge-warn"], expired: ["Expired", "one-badge-warn"] } as const;

// Board 99: the individual member's Billing. A member whose college holds the seat has no Billing tab, and this address sends them Home (server side).
export default async function BillingPage() {
  const me = await requireMember();
  const v = await billingView(me.memberId);
  if (!v) redirect("/home");
  const [pill, pillClass] = PILL[v.status];
  return (
    <>
      <h1 className="m-h1-lg">Billing</h1>
      <p className="one-muted bl-sub">Your individual membership. This page is shown only to members who joined on their own.</p>
      <div className="bl-grid">
        <div className="bl-card">
          <div className="one-eyebrow">Your membership</div>
          <div className="bl-head"><div className="bl-title">DOS Club individual, 52 weeks</div><span className={`one-badge ${pillClass}`}>{pill}</span></div>
          <div className="bl-row"><span>Term</span><span>{v.start && v.lastDay ? `${long(v.start)} to ${long(v.lastDay)}` : "Not started"}</span></div>
          <div className="bl-row"><span>Renewal due</span><span>{v.due ? long(v.due) : "Not set"}</span></div>
          <div className="bl-row"><span>{v.priceOn ? `Renewal price on ${long(v.priceOn)}` : "Renewal price"}</span><span>{v.price !== null ? `${rs(v.price)}, without GST` : "Not set"}</span></div>
          <div className="bl-row"><span>Payment gateway charge</span><span>{v.gatewayPercent > 0 ? `${v.gatewayPercent}% of the price, added on the payment page` : "None"}</span></div>
          {v.idCard && <div className="bl-row"><span>Student ID card</span><span>Approved on {long(v.idCard.approvedOn)}</span></div>}
          {v.state === "renewed" && v.renewedUntil ? (
            <div className="bl-note bl-block">You are renewed until {long(v.renewedUntil)}. Nothing to pay now.</div>
          ) : v.open ? (
            <>
              <div className="bl-btns"><Link className="one-btn bl-btn" href="/renew">Renew now</Link></div>
              <div className="bl-note">Renew opens 30 days before the due date.</div>
            </>
          ) : (
            <div className="bl-block">
              <div className="bl-state-title">Renewal opens on {v.opensOn ? long(v.opensOn) : "the date shown"}</div>
              <div className="bl-sub">30 days before the due date.</div>
              <div className="bl-btns"><button className="one-btn bl-btn" type="button" disabled>Renew now</button></div>
            </div>
          )}
        </div>
        <div className="bl-table">
          <div className="bl-tt">Payment history</div>
          <div className="bl-th" role="row"><div>Date</div><div>What for</div><div>Price</div><div>Status</div><div>Receipt</div></div>
          {v.history.length === 0 && <div className="bl-foot">No payments yet. Your renewals appear here.</div>}
          {v.history.map((h) => (
            <div key={h.id} className="bl-hrow" role="row">
              <div>{long(h.on)}</div>
              <div>{h.kind === "joining" ? "Joining, 52 weeks" : "Renewal, 52 weeks"}</div>
              <div>{rs(h.price)}</div>
              <div><span className={`one-badge ${STATUS[h.status][1]}`}>{STATUS[h.status][0]}</span></div>
              <div>{h.status === "PAID" ? <a className="one-btn one-btn-ghost bl-btn" href={`/billing/receipt/${h.id}`}>Receipt</a> : <span className="bl-muted">None</span>}</div>
            </div>
          ))}
          <div className="bl-foot">Payments are made on the Open Source Friday website. The receipt shows the price and the gateway charge.</div>
        </div>
      </div>
    </>
  );
}
