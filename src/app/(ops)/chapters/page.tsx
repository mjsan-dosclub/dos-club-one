import Link from "next/link";
import { formatDay } from "@/lib/format-time";
import { requirePageAdmin } from "@/server/page-auth";
import { listChapters, type ChapterRow } from "@/server/chapters";
import { Notice } from "../../(sign-in)/ui";
import { StatusBadge } from "../status-badge";
import { DataTable, PersonCell, type Column } from "@/components/admin/data-table";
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
  const columns: Column<ChapterRow>[] = [
    { header: "Chapter", width: "2fr", sort: { asc: "name", desc: "name_desc" }, render: (c) => <PersonCell name={c.name} href={`/chapters/${c.id}`} sub={c.adminName ? `${c.adminName} · ${c.adminEmail}` : undefined} /> },
    { header: "Seats", width: "0.7fr", sort: { asc: "seats_asc", desc: "seats_desc" }, render: (c) => c.seats ?? "—" },
    { header: "Used", width: "0.7fr", render: (c) => c.seatsUsed },
    { header: "Term", width: "1.6fr", sort: { asc: "start_asc", desc: "start_desc" }, render: (c) => termText(c) },
    { header: "Status", width: "1fr", render: (c) => <StatusBadge status={c.status} /> },
    { header: "Actions", width: "1fr", render: (c) => <Link className="one-btn one-btn-ghost" href={`/chapters/${c.id}`}>Open</Link> },
  ];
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
      <FilterBar fields={fields} q={q} action="/chapters" exportHref={`/chapters/export${exportQuery ? `?${exportQuery}` : ""}`} />
      <DataTable columns={columns} rows={rows} getKey={(c) => c.id} caption="Chapters" empty={all.filter((r) => r.kind === "COLLEGE").length === 0 ? "No college chapters yet. Create the first one when a college has paid." : "No chapters match."} base="/chapters" q={q} sort={q.sort ?? "name"} serial />
      <div style={{ marginTop: 16 }}>
        <Notice title="Every student belongs to exactly one chapter">
          A student from a college sits in that college chapter. If someone registers or upgrades after their chapter has expired, or has no college chapter, they join the common DOS Club chapter as an individual. Skills, Insights and Internships all read students from here.
        </Notice>
      </div>
    </>
  );
}
