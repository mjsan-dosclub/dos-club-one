import Link from "next/link";
import { notFound } from "next/navigation";
import { getEvent } from "@/server/events";
import { requirePageAdmin } from "@/server/page-auth";
import { ConfirmForm } from "../../confirm-form";
import { archiveAction } from "../../actions";
import { PageHead } from "../../ui";

export const metadata = { title: { absolute: "Archive event · DOS Club One" } };

export default async function ArchivePage({ params }: { params: Promise<{ id: string }> }) {
  const me = await requirePageAdmin(["SUPER_ADMIN"]);
  const { id } = await params;
  const e = /^[1-9]\d{0,9}$/.test(id) ? await getEvent(Number(id), me).catch(() => null) : null;
  if (!e) notFound();
  return (
    <>
      <PageHead title={`Archive episode ${e.episode_number}`} sub={e.title ?? ""} />
      <div className="one-card" style={{ maxWidth: 640 }}>
        {e.policy.can_archive ? (
          <>
            <p>Archiving closes registration and moves the event to Archived events. Registrations and attendance are kept, and you can unarchive it later.</p>
            <ConfirmForm action={archiveAction.bind(null, e.id)} phrase={`ARCHIVE EPISODE ${e.episode_number}`} label="Archive event" />
          </>
        ) : (
          <p>Only completed, unarchived events can be archived.</p>
        )}
        <div className="one-actions"><Link className="one-btn one-btn-ghost" href="/events/past">Back to Past events</Link></div>
      </div>
    </>
  );
}
