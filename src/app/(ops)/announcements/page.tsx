import { todayInIndia } from "@/lib/chapter";
import { requirePageAdmin } from "@/server/page-auth";
import { listAnnouncements, subjectOptions } from "@/server/announcements";
import { PageHead } from "../events/ui";
import { AnnounceForm } from "./announce-form";

export const metadata = { title: { absolute: "Announcements · DOS Club One" } };

const when = (d: Date) => d.toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" });

// Announcements (canvas 53): tell students about new roles and skills.
export default async function AnnouncementsPage() {
  const me = await requirePageAdmin(["SUPER_ADMIN"]);
  const [opts, list] = await Promise.all([subjectOptions(), listAnnouncements(me)]);
  const last = list.find((a) => a.sentAt);
  const waiting = list.filter((a) => !a.sentAt);
  return (
    <>
      <PageHead title="Announcements" sub="Tell students about new roles and skills. This is what brings them back." />
      <AnnounceForm roles={opts.roles} skills={opts.skills} today={todayInIndia()} />
      <section className="one-card" style={{ marginTop: 20 }} aria-labelledby="ann-last">
        <span className="one-eyebrow" id="ann-last">Last announcement</span>
        {last ? (
          <>
            <h3 style={{ marginTop: 6 }}>{last.subjectName} {last.type === "NEW_ROLE" ? "role" : "skill"} · {when(last.sentAt!)}</h3>
            <p className="one-muted">Delivered {last.deliveredCount}</p>
          </>
        ) : <p className="m-gap">Nothing sent yet.</p>}
      </section>
      {waiting.length > 0 && (
        <section className="one-card" style={{ marginTop: 20 }} aria-labelledby="ann-wait">
          <span className="one-eyebrow" id="ann-wait">Scheduled</span>
          <ul className="m-rows m-rows-tight" id="ann-wait-list">
            {waiting.map((a) => <li key={a.id}>{a.subjectName} {a.type === "NEW_ROLE" ? "role" : "skill"} · goes out on {a.scheduledFor ? when(a.scheduledFor) : "—"}</li>)}
          </ul>
        </section>
      )}
    </>
  );
}
