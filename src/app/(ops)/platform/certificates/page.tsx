import Link from "next/link";
import { certificateEvents } from "@/server/certificates";
import { requirePageAdmin } from "@/server/page-auth";
import { DataTable } from "@/components/admin/data-table";
import { PageHead } from "../../events/ui";

export const metadata = { title: { absolute: "Issue certificates · DOS Club One" } };

export default async function CertificatesPage() {
  const me = await requirePageAdmin(["SUPER_ADMIN"]);
  const rows = await certificateEvents(me);
  return (
    <>
      <PageHead title="Issue certificates" sub="Choose an episode. Certificates are issued by you, after you have checked attendance." />
      <DataTable
        caption="Episodes" base="/platform/certificates" q={{}} rows={rows} getKey={(r) => r.id} empty="No episodes yet."
        columns={[
          { header: "Episode", width: "2.4fr", render: (r) => <Link className="dt-name" href={`/platform/certificates/${r.id}`}>EP {r.episode_number} · {r.title ?? "Untitled"}</Link> },
          { header: "Date", render: (r) => r.event_date },
          { header: "Issued", render: (r) => r.issued },
          { header: "Revoked", render: (r) => r.revoked },
          { header: "Certificate title", render: (r) => (r.has_title ? "Set" : <span className="one-muted">Missing</span>) },
        ]}
      />
    </>
  );
}
