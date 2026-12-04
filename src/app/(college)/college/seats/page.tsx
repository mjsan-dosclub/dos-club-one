import { formatDay } from "@/lib/format-time";
import { requireCollegeAdmin } from "@/server/page-auth";
import { listSeats } from "@/server/seats";
import { Notice } from "../../../(sign-in)/ui";
import { SeatsPanel } from "./seats-panel";

export const metadata = { title: { absolute: "Seats and invites · DOS Club One" } };

export default async function SeatsPage() {
  const me = await requireCollegeAdmin();
  const { seats, summary } = await listSeats(me);
  const d = new Date(`${summary.endsOn}T00:00:00Z`);
  const suspended = summary.status.kind === "suspended";
  const ended = summary.status.kind === "grace" || summary.status.kind === "expired" || suspended;
  const canAdd = !ended && summary.used < summary.seats;
  return (
    <>
      <h1 className="cl-h1">Seats and invites</h1>
      <div className="one-sub" style={{ marginTop: 6 }}>Fill the seats Super Admin gave you. Copy each invite and send it on WhatsApp.</div>
      <div className="one-sub" style={{ marginTop: 4 }}><b>{summary.chapterName}</b> &middot; {summary.used} of {summary.seats} seats used</div>
      {suspended && (
        <div style={{ marginTop: 14 }}>
          <Notice danger title="This chapter is suspended">You can look at your students, but seats and invites cannot be changed until DOS Club reactivates the chapter. Please contact DOS Club support.</Notice>
        </div>
      )}
      <SeatsPanel seats={seats} canAdd={canAdd} />
      <div style={{ marginTop: 16 }}>
        <Notice title="Replacing a student">A new student takes the same seat and ends when the chapter ends on {formatDay(d)} {d.getUTCFullYear()}. The term is not extended.</Notice>
      </div>
    </>
  );
}
