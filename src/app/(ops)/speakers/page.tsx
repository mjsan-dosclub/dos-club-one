import Link from "next/link";
import { FlashNotice } from "@/components/admin/chrome";
import { HttpError } from "@/server/http";
import { requirePageAdmin } from "@/server/page-auth";
import { listSpeakers, speakerDomainChoices } from "@/server/speakers";
import { FilterBar, PageHead, Pager, parseQuery, type FilterField } from "../events/ui";
import { osfPhotoById, speakerPhotoSrc, storedPhotoSrc } from "@/lib/speaker-photo";
import { osfSpeakerPhotos } from "@/server/osf-photos";
import { FeatureStar } from "./feature-star";
import { SpeakerPhoto } from "./speaker-photo";

export const metadata = { title: { absolute: "Speakers · DOS Club One" } };

const SAVED: Record<string, string> = { created: "Speaker added.", updated: "Speaker updated. Every page that shows this speaker now uses the new details." };

export default async function SpeakersPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const me = await requirePageAdmin(["SUPER_ADMIN"]);
  const q = parseQuery(await searchParams);
  const { saved, ...query } = q;
  const domains = await speakerDomainChoices(me);
  const fields: FilterField[] = [
    { key: "search", label: "Search speakers", placeholder: "Name, designation or company" },
    { key: "domain", label: "Domain", options: [["", "All domains"], ...domains.map((d): [string, string] => [d.key, d.label])] },
    { key: "status", label: "Website", options: [["", "All"], ["shown", "Shown"], ["hidden", "Hidden"]] },
    { key: "featured", label: "Featured", options: [["", "Any"], ["yes", "Featured only"]] },
  ];
  const osf = await osfSpeakerPhotos();
  const photoOf = (r: { id: number; photo_url: string | null; updated_at: string }) => storedPhotoSrc(r.photo_url, r.id, r.updated_at) ?? speakerPhotoSrc(r.photo_url, process.env.SUPABASE_URL) ?? speakerPhotoSrc(osf?.get(r.id)) ?? (osf ? null : osfPhotoById(r.id, new Date(r.updated_at)));
  let list, error: string | null = null;
  try { list = await listSpeakers(me, query); } catch (e) { error = e instanceof HttpError ? e.publicMessage : "Check the filters and try again."; }
  const exportQs = new URLSearchParams(Object.entries(query).filter((e): e is [string, string] => !!e[1] && e[0] !== "page")).toString();
  return (
    <>
      <PageHead title="Speakers" sub="One record per speaker. A change here, including the photo, updates the home page, episodes, speakers page and registration panel. Speakers are never deleted; hide them from the website instead. Star a speaker to show them first (in random order) on the home page.">
        <Link className="one-btn sp-new" href="/speakers/new">New speaker</Link>
      </PageHead>
      <FlashNotice text={saved ? (SAVED[saved] ?? null) : null} dismissHref="/speakers" />
      <FilterBar fields={fields} q={query} action="/speakers" exportHref={`/speakers/export?${exportQs}`} />
      {error && <div role="alert" className="one-error" style={{ margin: "12px 0" }}>{error}</div>}
      <div className="sp-wrap">
        <div className="sp-table" role="table" aria-label="Speakers">
          <div className="sp-th" role="row">
            <div role="columnheader">Photo</div>
            <div role="columnheader">{query.sort === "name" || !query.sort ? <Link href={`/speakers?${new URLSearchParams({ ...query, sort: "name_desc" }).toString()}`}>Name</Link> : <Link href={`/speakers?${new URLSearchParams({ ...query, sort: "name" }).toString()}`}>Name</Link>}</div>
            <div role="columnheader">Role</div>
            <div role="columnheader">Domains</div>
            <div role="columnheader">Website</div>
            <div role="columnheader" />
          </div>
          {(list?.data ?? []).length === 0 && <div className="sp-empty">No speakers yet.</div>}
          {(list?.data ?? []).map((r) => (
            <div key={`${r.id}:${r.updated_at}:${r.is_featured}`} className="sp-row" role="row">
              <div><SpeakerPhoto src={photoOf(r)} name={r.name} /></div>
              <div className="sp-name"><FeatureStar id={r.id} name={r.name} featured={r.is_featured} /><b>{[r.honorific, r.name].filter(Boolean).join(" ")}</b></div>
              <div>{[r.designation, r.company].filter(Boolean).join(", ") || "—"}</div>
              <div>{r.domain_labels.join(", ") || "—"}</div>
              <div><span className={`sp-pill ${r.is_published ? "sp-pill-on" : "sp-pill-off"}`}>{r.is_published ? "Shown" : "Hidden"}</span></div>
              <div><Link className="one-btn one-btn-ghost" href={`/speakers/${r.id}/edit`}>Edit</Link></div>
            </div>
          ))}
        </div>
        {list && <Pager page={list} base="/speakers" q={query} />}
      </div>
    </>
  );
}
