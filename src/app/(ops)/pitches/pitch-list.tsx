import Link from "next/link";
import { FlashNotice } from "@/components/admin/chrome";
import { DataTable } from "@/components/admin/data-table";
import { dayText, FilterBar, PageHead, Pager, parseQuery, type FilterField } from "../events/ui";
import { HttpError } from "@/server/http";
import { requirePageAdmin } from "@/server/page-auth";
import { listPitches, trashIds } from "@/server/pitches";
import { PITCH_STATUS_LABEL, PITCH_STATUSES } from "@/lib/validation/pitch";
import { speakerDomainChoices } from "@/server/speakers";
import { EmptyTrash, RestoreButton, TrashButton } from "./pitch-controls";

const NOTICE: Record<string, string> = { moved: "Enquiry moved to Trash. You can restore it from Enquiry trash.", restored: "Enquiry restored.", deleted: "Enquiry permanently deleted." };

/** The Speaker pitches table and, with `trash`, the Enquiry trash (same columns, other actions). */
export async function PitchList({ searchParams, trash }: { searchParams: Record<string, string | string[] | undefined>; trash: boolean }) {
  const me = await requirePageAdmin(["SUPER_ADMIN"]);
  const q = parseQuery(searchParams);
  const { moved, restored, deleted, ...query } = q;
  const base = trash ? "/pitches/trash" : "/pitches";
  const notice = moved ? NOTICE.moved : restored ? NOTICE.restored : deleted ? NOTICE.deleted : null;
  const domains = await speakerDomainChoices(me);
  // The trash lists every status; the main list starts at New.
  const effective: Record<string, string | undefined> = { status: trash ? "all" : "new", ...query };
  const fields: FilterField[] = [
    { key: "search", label: "Search enquiries", placeholder: "Name, email, mobile, company or session" },
    { key: "status", label: "Status", options: [["all", "All statuses"], ...PITCH_STATUSES.map((s): [string, string] => [s, PITCH_STATUS_LABEL[s]])] },
    { key: "domain", label: "Domain", options: [["", "All domains"], ...domains.map((d): [string, string] => [d.key, d.label])] },
    { key: "from", label: "Received from (IST)", type: "date" },
    { key: "to", label: "Received through (IST)", type: "date" },
  ];
  let list, error: string | null = null;
  try { list = await listPitches(me, effective, { trash }); } catch (e) { error = e instanceof HttpError ? e.publicMessage : "Check the filters and try again."; }
  const ids = trash ? await trashIds(me) : [];
  const exportQs = new URLSearchParams(Object.entries(effective).filter((e): e is [string, string] => !!e[1] && e[0] !== "page")).toString();
  return (
    <>
      {trash && <nav aria-label="Breadcrumb" className="one-sub"><Link className="dt-name" href="/pitches">Speaker pitches</Link> / Trash</nav>}
      <PageHead title={trash ? "Enquiry trash" : "Speaker pitches"} sub={trash ? "Restore enquiries or permanently remove them." : "Enquiries from people who want to speak. New ones are shown first."}>
        {!trash && <Link className="one-btn one-btn-ghost" href="/pitches/trash">Enquiry trash</Link>}
      </PageHead>
      <FlashNotice text={notice} dismissHref={base} />
      <FilterBar fields={fields} q={effective} action={base} exportHref={`/pitches/export?${exportQs}${trash ? "&trash=true" : ""}`} />
      {error && <div role="alert" className="one-error" style={{ margin: "12px 0" }}>{error}</div>}
      <div style={{ marginTop: 16 }}>
        <DataTable
          caption={trash ? "Enquiry trash" : "Speaker pitches"} base={base} q={effective} sort={effective.sort ?? "newest"} rows={list?.data ?? []} getKey={(r) => r.id}
          empty={trash ? "The trash is empty." : "No enquiries match these filters."} startIndex={list ? (list.page - 1) * list.page_size : 0}
          columns={[
            { header: "Speaker", width: "2fr", sort: { asc: "name", desc: "name_desc" }, render: (r) => <><Link className="dt-name" href={`/pitches/${r.id}`}>{r.name}</Link><div className="one-muted dt-sub">{r.email}</div></> },
            { header: "Session", width: "2.4fr", sort: { asc: "title", desc: "title_desc" }, render: (r) => <Link className="dt-name" href={`/pitches/${r.id}`}>{r.title}</Link> },
            { header: "Company", width: "1.6fr", sort: { asc: "company", desc: "company_desc" }, render: (r) => <>{r.company ?? "—"}<div className="one-muted dt-sub">{r.speaker_role ?? r.role_company}</div></> },
            { header: "Domain", width: "1.2fr", render: (r) => r.domain_label ?? "—" },
            { header: "Status", width: "1fr", render: (r) => PITCH_STATUS_LABEL[r.status] },
            { header: "Received", width: "1.2fr", sort: { asc: "oldest", desc: "newest" }, render: (r) => dayText(r.created_at.slice(0, 10)) },
            { header: "Actions", width: "1.6fr", render: (r) => (trash ? <RestoreButton id={r.id} /> : <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}><Link className="dt-name" href={`/pitches/${r.id}`}>View</Link><TrashButton id={r.id} /></div>) },
          ]}
        />
        {list && <Pager page={list} base={base} q={effective} />}
      </div>
      {trash && ids.length > 0 && <EmptyTrash ids={ids} />}
    </>
  );
}
