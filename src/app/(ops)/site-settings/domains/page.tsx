import { listDomains } from "@/server/site-settings";
import { requirePageAdmin } from "@/server/page-auth";
import { PageHead } from "../../events/ui";
import { AddDomainForm, DomainRow } from "./domain-forms";

export const metadata = { title: { absolute: "Domains · DOS Club One" } };

export default async function DomainsPage() {
  const me = await requirePageAdmin(["SUPER_ADMIN"]);
  const rows = await listDomains(me);
  return (
    <>
      <PageHead title="Domains" sub="Topic domains used for speakers, episodes and tips.">
        <button className="one-btn ss-btn" type="submit" form="add-domain">New domain</button>
      </PageHead>
      <div className="ss-card">
        <AddDomainForm />
        <div className="ss-table" role="table" aria-label="Domains">
          <div className="ss-th" role="row"><div role="columnheader">Name</div><div role="columnheader" /></div>
          {rows.length === 0 && <div className="ss-empty">No domains yet.</div>}
          {rows.map((r) => <DomainRow key={`${r.key}:${r.label}:${r.is_active}`} domainKey={r.key} label={r.label} active={r.is_active} speakers={r.speaker_count} episodes={r.episode_count} />)}
        </div>
      </div>
    </>
  );
}
