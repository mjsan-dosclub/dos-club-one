import Link from "next/link";
import { certificateEvents } from "@/server/certificates";
import { requirePageAdmin } from "@/server/page-auth";
import { DataTable } from "@/components/admin/data-table";
import { Pager } from "@/components/admin/pager";
import { pageOf } from "@/lib/pagination";
import { PageHead } from "../../events/ui";

export const metadata = { title: { absolute: "Issue certificates · DOS Club One" } };

export default async function CertificatesPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const me = await requirePageAdmin(["SUPER_ADMIN"]);
  const list = pageOf(await certificateEvents(me), await searchParams);
  return (
    <>
      <PageHead title="Issue certificates" sub="Choose an episode. Certificates are issued by you, after you have checked attendance." />
      <DataTable
        caption="Episodes" base="/platform/certificates" q={{}} rows={list.rows} startIndex={list.start} getKey={(r) => r.id} empty="No episodes yet."
        columns={[
          { header: "Episode", width: "2.4fr", render: (r) => <Link className="dt-name" href={`/platform/certificates/${r.id}`}>EP {r.episode_number} · {r.title ?? "Untitled"}</Link> },
          { header: "Date", render: (r) => r.event_date },
          { header: "Issued", render: (r) => r.issued },
          { header: "Revoked", render: (r) => r.revoked },
          { header: "Certificate title", render: (r) => (r.has_title ? "Set" : <span className="one-muted">Missing</span>) },
        ]}
      />
      <Pager page={list} base="/platform/certificates" q={{ page_size: String(list.page_size) }} />
    </>
  );
}
