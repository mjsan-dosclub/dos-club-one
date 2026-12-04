import Link from "next/link";
import { FlashNotice } from "@/components/admin/chrome";
import { DataTable } from "@/components/admin/data-table";
import { dayText, FilterBar, PageHead, Pager, parseQuery, type FilterField } from "../events/ui";
import { HttpError } from "@/server/http";
import { requirePageAdmin } from "@/server/page-auth";
import { getPitch, listPitches, trashIds } from "@/server/pitches";
import { PITCH_STATUS_LABEL, PITCH_STATUSES } from "@/lib/validation/pitch";
import { speakerDomainChoices } from "@/server/speakers";
import { DeleteForever, EmptyTrash, RefreshStatus, RestoreButton, SendThankYou, StatusForm, TrashButton } from "./pitch-controls";
import { PitchTable } from "./pitch-table";
import { THANK_YOU_LABEL } from "@/lib/validation/pitch";

const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const short = (iso: string) => `${Number(iso.slice(8, 10))} ${MON[Number(iso.slice(5, 7)) - 1]}`;
const istDay = (iso: string) => new Date(new Date(iso).getTime() + 5.5 * 3600_000).toISOString().slice(0, 10);

const NOTICE: Record<string, string> = { moved: "Enquiry moved to Trash. You can restore it from Enquiry trash.", restored: "Enquiry restored.", deleted: "Enquiry permanently deleted." };

/** The Speaker pitches table and, with `trash`, the Enquiry trash (same columns, other actions). */
export async function PitchList({ searchParams, trash }: { searchParams: Record<string, string | string[] | undefined>; trash: boolean }) {
  const me = await requirePageAdmin(["SUPER_ADMIN"]);
  const q = parseQuery(searchParams);
  const { moved, restored, deleted, open, ...query } = q;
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
  const opened = !trash && open && /^[1-9]\d{0,9}$/.test(open) ? await getPitch(me, Number(open)) : null;
  const exportQs = new URLSearchParams(Object.entries(effective).filter((e): e is [string, string] => !!e[1] && e[0] !== "page")).toString();
  if (!trash) {
    return (
      <>
        <PageHead title="Speaker pitches" sub="Enquiries from the Speak at OSF form.">
          <Link className="one-btn one-btn-ghost pt-btn" href={opened ? `/pitches?open=${opened.id}` : "/pitches"}>Refresh</Link>
          <Link className="one-btn one-btn-ghost pt-btn" href="/pitches/trash">Trash</Link>
        </PageHead>
        <FlashNotice text={notice} dismissHref={base} />
        <FilterBar fields={fields} q={effective} action={base} exportHref={`/pitches/export?${exportQs}`} />
        {error && <div role="alert" className="one-error" style={{ margin: "12px 0" }}>{error}</div>}
        <PitchTable rows={list?.data ?? []} startIndex={list ? (list.page - 1) * list.page_size : 0} empty="No enquiries match these filters." />
        {list && <Pager page={list} base={base} q={effective} />}
        {opened && (
          <section className="pt-detail" aria-labelledby="pt-detail-h">
            <div id="pt-detail-h" className="pt-detail-title">{opened.name}: details</div>
            <div className="pt-grid">
              {([
                ["Full name", opened.name], ["Email", opened.email], ["Mobile number", opened.mobile_number ?? "Not provided"], ["Role", opened.speaker_role ?? "Not separately recorded"],
                ["Company / organisation", opened.company ?? "Not separately recorded"], ["Role and company (original submission)", opened.role_company], ["LinkedIn / submitted profile", opened.link ?? "Not provided"],
                ["Domain", opened.domain_label ?? "Not provided"], ["Best time to call (IST)", opened.preferred_call_time ?? "Not provided"],
                ["Preferred Fridays", opened.preferred_fridays.length ? opened.preferred_fridays.map((d) => short(d)).join(", ") : "Flexible"],
                ["Received", short(istDay(opened.created_at))], ["Last updated", short(istDay(opened.updated_at))],
              ] as [string, string][]).map(([k, v]) => <div key={k}><div className="pt-label">{k}</div><div className="pt-val">{v}</div></div>)}
            </div>
            <div className="pt-abs"><div className="pt-label">What participants will walk away with</div><div className="pt-val pt-abs-text">{opened.abstract}</div></div>
            <div className="pt-actions">
              <SendThankYou id={opened.id} email={opened.email} disabled={!["not_requested", "failed", "skipped"].includes(opened.thank_you_status)} />
              <RefreshStatus href={`/pitches?open=${opened.id}`} />
              <TrashButton id={opened.id} link />
            </div>
            <div className="pt-status-line">Thank-you email: {THANK_YOU_LABEL[opened.thank_you_status]}{opened.thank_you_error ? `. ${opened.thank_you_error}` : ""}</div>
            <div className="pt-status-form"><StatusForm id={opened.id} status={opened.status} /></div>
          </section>
        )}
      </>
    );
  }
  return (
    <>
      <PageHead title="Enquiry trash" sub="Trashed enquiries stay here until restored or deleted permanently.">
        <Link className="one-btn one-btn-ghost pt-btn" href="/pitches/trash">Refresh</Link>
        {ids.length > 0 ? <EmptyTrash ids={ids} /> : <button type="button" className="one-btn one-btn-ghost pt-btn" disabled>Empty trash</button>}
      </PageHead>
      <div className="pt-tabs"><Link href="/pitches">Enquiries</Link><span aria-current="page" className="pt-tab-on">Trash</span></div>
      <FlashNotice text={notice} dismissHref={base} />
      <FilterBar fields={fields} q={effective} action={base} exportHref={`/pitches/export?${exportQs}&trash=true`} />
      {error && <div role="alert" className="one-error" style={{ margin: "12px 0" }}>{error}</div>}
      <div className="pt-table" role="table" aria-label="Enquiry trash">
        <div className="pt-th pt-trash-cols" role="row"><div>Full name</div><div>Role and company</div><div>Moved to trash</div><div /></div>
        {(list?.data ?? []).length === 0 && <div className="pt-empty">The trash is empty.</div>}
        {(list?.data ?? []).map((r) => (
          <div key={r.id} className="pt-row pt-trash-cols" role="row">
            <div><b>{r.name}</b></div>
            <div>{r.speaker_role || r.company ? [r.speaker_role, r.company].filter(Boolean).join(", ") : r.role_company}</div>
            <div>{r.deleted_at ? short(istDay(r.deleted_at)) : ""}</div>
            <div className="pt-row-actions"><RestoreButton id={r.id} /><DeleteForever id={r.id} /></div>
          </div>
        ))}
      </div>
      {list && <Pager page={list} base={base} q={effective} />}
    </>
  );
}
