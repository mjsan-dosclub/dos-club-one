import Link from "next/link";
import { requirePageAdmin } from "@/server/page-auth";
import { interestMaster } from "@/server/interest-master";
import { GROUPS } from "@/server/zing-lists";
import { PageHead } from "../../events/ui";
import { AddForm, MasterTable, TagRow } from "./master-ui";

export const metadata = { title: { absolute: "Interest master · DOS Club One" } };

export default async function InterestsPage({ searchParams }: { searchParams: Promise<{ group?: string }> }) {
  const me = await requirePageAdmin(["SUPER_ADMIN"]);
  const { group: g } = await searchParams;
  const group = GROUPS.some(([k]) => k === g) ? g! : "THEME";
  const { rows, tags } = await interestMaster(me);
  return (
    <>
      <PageHead title="Interest master" sub="The lists students pick from and follow. They drive Aha picks, team match and push alerts." />
      <nav className="m-pills hk-pills" aria-label="Interest groups">{GROUPS.map(([k, l]) => <Link key={k} href={`/hackathons/interests?group=${k}`} aria-current={k === group ? "page" : undefined} className={k === group ? "m-pill-on" : undefined}>{l} · {rows.filter((r) => r.group === k).length}</Link>)}</nav>
      <div className="zing-two hk-int">
        <MasterTable rows={rows} group={group} />
        <div><AddForm group={group} />
          <section className="one-card"><h3 style={{ marginTop: 0 }}>How changes work</h3><ul className="zing-why"><li>✓ Rename changes the name everywhere, for members and hackathons.</li><li>✓ Hide removes it from the pickers. People who already follow it keep it.</li><li>✓ Merge moves followers into another interest in the same group.</li><li>✓ Every change is written to the Audit log.</li></ul></section></div>
      </div>
      <section className="one-card"><h2 style={{ marginTop: 0 }}>New tags from scraped hackathons</h2><p className="one-help">Tags the scrapers found that are not in the master yet. Map each one so students can follow it.</p>
        {tags.length === 0 ? <p className="one-muted">No new tags.</p> : tags.map((t) => <TagRow key={t.id} t={t} interests={rows.filter((r) => r.active).map((r) => ({ id: r.id, name: r.name }))} />)}</section>
    </>
  );
}
