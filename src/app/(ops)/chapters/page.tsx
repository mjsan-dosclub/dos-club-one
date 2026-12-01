import Link from "next/link";
import { formatDay } from "@/lib/format-time";
import { requirePageAdmin } from "@/server/page-auth";
import { listChapters, type ChapterRow } from "@/server/chapters";
import { Notice } from "../../(sign-in)/ui";
import { StatusBadge } from "../status-badge";

export const metadata = { title: { absolute: "Chapters · DOS Club One" } };

const fmt = (iso: string) => formatDay(new Date(`${iso}T00:00:00Z`)) + " " + new Date(`${iso}T00:00:00Z`).getUTCFullYear();

function termText(c: ChapterRow): string {
  if (c.kind === "COMMON") return "Each member 52 weeks from join date";
  if (c.status.kind === "not_started") return `Starts ${fmt(c.startsOn)}`;
  if (c.status.kind === "suspended") return `${fmt(c.startsOn)} – ${fmt(c.endsOn)}`;
  if (c.status.kind === "grace" || c.status.kind === "expired") return `Ended ${fmt(c.endsOn)}`;
  return `${fmt(c.startsOn)} – ${fmt(c.endsOn)}`;
}

export default async function ChaptersPage() {
  const me = await requirePageAdmin(["SUPER_ADMIN"]);
  const rows = await listChapters(me);
  const colleges = rows.filter((r) => r.kind === "COLLEGE");
  return (
    <>
      <div className="ops-pagehead">
        <div>
          <h1>Chapters</h1>
          <div className="one-sub" style={{ marginTop: 4 }}>College chapters and the common DOS Club chapter.</div>
        </div>
        <div className="one-actions" style={{ marginTop: 0 }}>
          <Link className="one-btn one-btn-ghost" href="/chapters/deleted">Deleted chapters</Link>
          <Link className="one-btn" href="/chapters/new">Create chapter</Link>
        </div>
      </div>
      <div className="ops-table" role="table" aria-label="Chapters">
        <div className="ops-row ops-head" role="row">
          <div role="columnheader">Chapter</div><div role="columnheader">Seats</div><div role="columnheader">Used</div><div role="columnheader">Term</div><div role="columnheader">Status</div><div role="columnheader">Actions</div>
        </div>
        {colleges.length === 0 && <div className="ops-empty" role="row">No college chapters yet. Create the first one when a college has paid.</div>}
        {rows.map((c) => (
          <div className="ops-row" role="row" key={c.id}>
            <div role="cell"><b>{c.name}</b></div>
            <div role="cell">{c.seats ?? "—"}</div>
            <div role="cell">{c.seatsUsed}</div>
            <div role="cell">{termText(c)}</div>
            <div role="cell"><StatusBadge status={c.status} /></div>
            <div role="cell"><Link className="one-btn one-btn-ghost" href={`/chapters/${c.id}`}>Open</Link></div>
          </div>
        ))}
      </div>
      <div style={{ marginTop: 16 }}>
        <Notice title="Every student belongs to exactly one chapter">
          A student from a college sits in that college chapter. If someone registers or upgrades after their chapter has expired, or has no college chapter, they join the common DOS Club chapter as an individual. Skills, Insights and Internships all read students from here.
        </Notice>
      </div>
    </>
  );
}
