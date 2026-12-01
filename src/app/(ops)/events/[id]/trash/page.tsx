import Link from "next/link";
import { notFound } from "next/navigation";
import { getEvent, trashPreview } from "@/server/events";
import { HttpError } from "@/server/http";
import { requirePageAdmin } from "@/server/page-auth";
import { ConfirmForm } from "../../confirm-form";
import { trashAction } from "../../actions";
import { PageHead } from "../../ui";

export const metadata = { title: { absolute: "Delete event · DOS Club One" } };

export default async function TrashEventPage({ params }: { params: Promise<{ id: string }> }) {
  const me = await requirePageAdmin(["SUPER_ADMIN"]);
  const { id } = await params;
  const e = /^[1-9]\d{0,9}$/.test(id) ? await getEvent(Number(id), me).catch(() => null) : null;
  if (!e) notFound();
  let preview, error: string | null = null;
  try { preview = await trashPreview(e.id, me); } catch (x) { error = x instanceof HttpError ? x.publicMessage : "The event could not be checked."; }
  const counts = preview ? Object.entries(preview.counts).filter(([, n]) => n > 0) : [];
  return (
    <>
      <PageHead title={`Delete episode ${e.episode_number}`} sub={e.title ?? ""} />
      <div className="one-card" style={{ maxWidth: 640 }}>
        {error || !preview ? (
          <div role="alert" className="one-error">{error}</div>
        ) : (
          <>
            <p>The event and everything linked to it moves to Event trash, where you can restore it. It will be removed from the lists now.</p>
            <ul>{counts.map(([t, n]) => <li key={t}>{n} × {t.replaceAll("_", " ")}</li>)}</ul>
            <ConfirmForm action={trashAction.bind(null, e.id, preview.fingerprint)} phrase={`TRASH EPISODE ${e.episode_number}`} label="Move to trash" danger />
          </>
        )}
        <div className="one-actions"><Link className="one-btn one-btn-ghost" href="/events">Back to Events</Link></div>
      </div>
    </>
  );
}
