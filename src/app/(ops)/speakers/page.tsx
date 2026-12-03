import Link from "next/link";
import { FlashNotice } from "@/components/admin/chrome";
import { DataTable } from "@/components/admin/data-table";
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
      <PageHead title="Speakers" sub="One record per speaker. A change here, including the photo, updates every event that lists them. Star a speaker to show them first (in random order) on the home page.">
        <Link className="one-btn" href="/speakers/new">New speaker</Link>
      </PageHead>
      <FlashNotice text={saved ? (SAVED[saved] ?? null) : null} dismissHref="/speakers" />
      <FilterBar fields={fields} q={query} action="/speakers" exportHref={`/speakers/export?${exportQs}`} />
      {error && <div role="alert" className="one-error" style={{ margin: "12px 0" }}>{error}</div>}
      <div style={{ marginTop: 16 }}>
        <DataTable
          caption="Speakers" base="/speakers" q={query} sort={query.sort ?? "name"} rows={list?.data ?? []} getKey={(r) => `${r.id}:${r.updated_at}:${r.is_featured}`} empty="No speakers yet." startIndex={list ? (list.page - 1) * list.page_size : 0}
          columns={[
            { header: "Photo", width: "0.8fr", render: (r) => <SpeakerPhoto src={photoOf(r)} name={r.name} /> },
            { header: "Name", width: "2.4fr", sort: { asc: "name", desc: "name_desc" }, render: (r) => (
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <FeatureStar id={r.id} name={r.name} featured={r.is_featured} />
                <div>
                  <Link href={`/speakers/${r.id}/edit`} className="dt-name">{[r.honorific, r.name].filter(Boolean).join(" ")}</Link>
                  {r.episodes > 0 && <div className="one-muted dt-sub">{r.episodes} episode{r.episodes === 1 ? "" : "s"}</div>}
                </div>
              </div>
            ) },
            { header: "Role", width: "2fr", render: (r) => [r.designation, r.company].filter(Boolean).join(", ") || "—" },
            { header: "Domains", width: "2fr", render: (r) => r.domain_labels.join(", ") || "—" },
            { header: "Website", width: "1fr", render: (r) => (r.is_published ? "Shown" : "Hidden") },
            { header: "Updated", width: "1.2fr", sort: { asc: "updated_asc", desc: "updated_desc" }, render: (r) => r.updated_at.slice(0, 10) },
            { header: "Actions", width: "1fr", render: (r) => <Link className="dt-name" href={`/speakers/${r.id}/edit`}>Edit</Link> },
          ]}
        />
        {list && <Pager page={list} base="/speakers" q={query} />}
      </div>
    </>
  );
}
