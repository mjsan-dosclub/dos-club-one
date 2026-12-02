import { listDomains } from "@/server/site-settings";
import { requirePageAdmin } from "@/server/page-auth";
import { DataTable } from "@/components/admin/data-table";
import { PageHead } from "../../events/ui";
import { AddDomainForm, DomainRowForm } from "./domain-forms";

export const metadata = { title: { absolute: "Domains · DOS Club One" } };

export default async function DomainsPage() {
  const me = await requirePageAdmin(["SUPER_ADMIN"]);
  const rows = await listDomains(me);
  return (
    <>
      <PageHead title="Domains" sub="Topics used to group speakers and episodes on the website. Renaming a domain updates it everywhere. Uncheck “Shown” to hide a domain from the website filters and the Speak at OSF form; records that already use it keep it." />
      <AddDomainForm />
      <div className="m-gap">
        <DataTable
          caption="Domains" base="/site-settings/domains" q={{}} rows={rows} getKey={(r) => `${r.key}:${r.label}:${r.is_active}`} empty="No domains yet." serial={false}
          columns={[
            { header: "Name", width: "3fr", render: (r) => <DomainRowForm domainKey={r.key} label={r.label} active={r.is_active} /> },
            { header: "Used by", width: "1.2fr", render: (r) => `${r.speaker_count} speaker${r.speaker_count === 1 ? "" : "s"} · ${r.episode_count} episode${r.episode_count === 1 ? "" : "s"}` },
          ]}
        />
      </div>
    </>
  );
}
