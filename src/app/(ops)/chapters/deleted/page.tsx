import Link from "next/link";
import { formatDay } from "@/lib/format-time";
import { listDeletedChapters } from "@/server/chapters";
import { requirePageAdmin } from "@/server/page-auth";
import { RestoreButton } from "./restore-button";

export const metadata = { title: { absolute: "Deleted chapters · DOS Club One" } };

export default async function DeletedChaptersPage() {
  const me = await requirePageAdmin(["SUPER_ADMIN"]);
  const rows = await listDeletedChapters(me);
  return (
    <>
      <div className="ops-pagehead">
        <div>
          <h1>Deleted chapters</h1>
          <div className="one-sub" style={{ marginTop: 4 }}>Restoring a chapter brings back its college admin sign-in. Nothing here is permanent.</div>
        </div>
        <Link className="one-btn one-btn-ghost" href="/chapters">Back to Chapters</Link>
      </div>
      <div className="ops-table" role="table" aria-label="Deleted chapters">
        <div className="seat-row ops-head" role="row"><div role="columnheader">Chapter</div><div role="columnheader">Deleted on</div><div role="columnheader" /><div role="columnheader">Action</div></div>
        {rows.length === 0 && <div className="ops-empty" role="row">No deleted chapters.</div>}
        {rows.map((r) => (
          <div className="seat-row" role="row" key={r.id}>
            <div role="cell"><b>{r.name}</b></div>
            <div role="cell">{formatDay(new Date(r.deletedAt))} {new Date(r.deletedAt).getUTCFullYear()}</div>
            <div role="cell" />
            <div role="cell"><RestoreButton id={r.id} /></div>
          </div>
        ))}
      </div>
    </>
  );
}
