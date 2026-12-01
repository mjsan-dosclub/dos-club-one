import Link from "next/link";
import { listTrash } from "@/server/events";
import { requirePageAdmin } from "@/server/page-auth";
import { PageHead } from "../ui";
import { TrashRow } from "./trash-row";

export const metadata = { title: { absolute: "Event trash · DOS Club One" } };

export default async function EventTrashPage() {
  const me = await requirePageAdmin(["SUPER_ADMIN"]);
  const rows = await listTrash(me);
  return (
    <>
      <PageHead title="Event trash" sub="Deleted upcoming events and test events. Restore brings an event back closed and silent.">
        <Link className="one-btn one-btn-ghost" href="/events/past">Past events</Link>
      </PageHead>
      {rows.length === 0 ? <div className="one-card">Trash is empty.</div> : rows.map((r) => <TrashRow key={r.id} row={r} />)}
    </>
  );
}
