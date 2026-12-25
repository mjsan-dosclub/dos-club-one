import Link from "next/link";
import { subscriptionView } from "@/server/chapter-subscription";
import { requireCollegeAdmin } from "@/server/page-auth";
import { KeepView } from "./keep-view";

export const metadata = { title: { absolute: "Subscription · DOS Club One" } };

const dayYear = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

// Board 96 (DC-160, DC-202): Choose students to keep, Waiting, Nothing to choose and Renewed. Active and Complimentary are DC-366. Loading and Could not load are loading.tsx and error.tsx.
export default async function SubscriptionPage() {
  const me = await requireCollegeAdmin();
  const v = await subscriptionView(me);
  return (
    <div className="cs-page">
      <div className="cs-head">
        <div>
          <h1>Subscription</h1>
          <div className="one-sub">Your chapter term and renewal. Colleges pay offline; DOS Club records the payment.</div>
        </div>
      </div>
      <div className="cs-gap" />
      {v.state === "choose" && <KeepView data={v.choose!} />}
      {v.state === "waiting" && (
        <div className="one-card cs-state">
          <div className="one-eyebrow">Waiting</div>
          <div>Waiting for DOS Club</div>
          <p>Your renewal is not recorded yet. Colleges pay offline. We will email you when it is.</p>
          {v.contactEmail && <div className="cs-state-btn"><a className="one-btn one-btn-ghost" href={`mailto:${v.contactEmail}`}>Contact DOS Club</a></div>}
        </div>
      )}
      {v.state === "complimentary" && (
        <div className="one-card cs-state">
          <div className="one-eyebrow">Complimentary</div>
          <div>Your chapter is complimentary</div>
          <p>DOS Club has given your college this term at no cost. Valid until {dayYear(v.validUntil!)}.</p>
        </div>
      )}
      {v.state === "active" && (
        <div className="one-card cs-state">
          <div className="one-eyebrow">Active</div>
          <div>Your chapter is active</div>
          <p>Valid until {dayYear(v.validUntil!)}. Renewal is not due yet.</p>
        </div>
      )}
      {v.state === "nothing" && (
        <div className="one-card cs-state">
          <div className="one-eyebrow">Nothing to choose</div>
          <div>No choice needed</div>
          <p>Your renewal has at least as many seats as students.</p>
          <div className="cs-state-btn"><Link className="one-btn one-btn-ghost" href="/college">Back to Overview</Link></div>
        </div>
      )}
      {v.state === "renewed" && (
        <div className="one-card cs-state">
          <div className="one-eyebrow">Renewed</div>
          <div>Renewed until {dayYear(v.renewed!.until)}</div>
          <p>{v.renewed!.kept} students keep access.</p>
          <div className="cs-state-btn"><Link className="one-btn one-btn-ghost" href="/college/students">Go to Students</Link></div>
        </div>
      )}
    </div>
  );
}
