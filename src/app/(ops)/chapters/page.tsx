import Link from "next/link";
import { formatDay } from "@/lib/format-time";
import { requirePageAdmin } from "@/server/page-auth";
import { listChapters, type ChapterRow } from "@/server/chapters";
import { Notice } from "../../(sign-in)/ui";
import { StatusBadge } from "../status-badge";
import { FilterBar, type FilterField } from "@/components/admin/filters";
import { filterChapters } from "@/lib/chapter-list";
import { parseQuery } from "../events/ui";

export const metadata = { title: { absolute: "Chapters · DOS Club One" } };

const fmt = (iso: string) => formatDay(new Date(`${iso}T00:00:00Z`)) + " " + new Date(`${iso}T00:00:00Z`).getUTCFullYear();

function termText(c: ChapterRow): string {
  if (c.kind === "COMMON") return "Each member 52 weeks from join date";
  if (c.status.kind === "not_started") return `Starts ${fmt(c.startsOn)}`;
  if (c.status.kind === "suspended") return `${fmt(c.startsOn)} – ${fmt(c.endsOn)}`;
  if (c.status.kind === "grace" || c.status.kind === "expired") return `Ended ${fmt(c.endsOn)}`;
  return `${fmt(c.startsOn)} – ${fmt(c.endsOn)}`;
}

const fields: FilterField[] = [
  { key: "search", label: "Search chapters", placeholder: "Chapter or college admin" },
  { key: "status", label: "Status", options: [["", "All chapters"], ["not_started", "Not started"], ["active", "Active"], ["grace", "Grace"], ["expired", "Expired"], ["suspended", "Suspended"], ["always_on", "Always on"]] },
];

export default async function ChaptersPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const me = await requirePageAdmin(["SUPER_ADMIN"]);
  const q = parseQuery(await searchParams);
  const all = await listChapters(me);
  const rows = filterChapters(all, q);
  const exportQuery = new URLSearchParams(Object.entries(q).filter((e): e is [string, string] => !!e[1] && e[0] !== "page")).toString();
  const sort = q.sort ?? "name";
  const href = (extra: Record<string, string>) => `/chapters?${new URLSearchParams({ ...Object.fromEntries(Object.entries(q).filter((e): e is [string, string] => !!e[1])), ...extra })}`;
  const empty = all.filter((r) => r.kind === "COLLEGE").length === 0 ? "No college chapters yet. Create the first one when a college has paid." : "No chapters match.";
  return (
    <>
      <div className="ops-pagehead">
        <div>
          <h1>Chapters</h1>
          <div className="one-sub" style={{ marginTop: 4 }}>College chapters and the common DOS Club chapter.</div>
        </div>
        <div className="one-actions" style={{ marginTop: 0 }}>
          <Link className="one-btn one-btn-ghost ch-btn" href="/chapters/deleted">Deleted chapters</Link>
          <Link className="one-btn ch-btn" href="/chapters/new">Create chapter</Link>
        </div>
      </div>
      <FilterBar fields={fields} q={q} action="/chapters" exportHref={`/chapters/export${exportQuery ? `?${exportQuery}` : ""}`} />
      <div className="ch-table" role="table" aria-label="Chapters">
        <div className="ch-th" role="row">
          <div role="columnheader"><Link href={href({ sort: sort === "name" ? "name_desc" : "name" })}>Chapter</Link></div>
          <div role="columnheader"><Link href={href({ sort: sort === "seats_desc" ? "seats_asc" : "seats_desc" })}>Seats</Link></div>
          <div role="columnheader">Used</div>
          <div role="columnheader"><Link href={href({ sort: sort === "start_asc" ? "start_desc" : "start_asc" })}>Term</Link></div>
          <div role="columnheader">Status</div>
          <div role="columnheader">Actions</div>
        </div>
        {rows.length === 0 && <div className="ch-empty">{empty}</div>}
        {rows.map((c) => (
          <div key={c.id} className="ch-row" role="row">
            <div role="cell"><b><Link href={`/chapters/${c.id}`} className="ch-name">{c.name}</Link></b></div>
            <div role="cell">{c.seats ?? "—"}</div>
            <div role="cell">{c.seatsUsed}</div>
            <div role="cell">{termText(c)}</div>
            <div role="cell"><StatusBadge status={c.status} /></div>
            <div role="cell"><Link className="one-btn one-btn-ghost ch-btn" href={`/chapters/${c.id}`}>Open</Link></div>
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
