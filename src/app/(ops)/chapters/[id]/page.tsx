import Link from "next/link";
import { notFound } from "next/navigation";
import { formatDay } from "@/lib/format-time";
import { getChapter } from "@/server/chapters";
import { requirePageAdmin } from "@/server/page-auth";
import { StatusBadge } from "../../status-badge";
import { ChapterActions } from "./chapter-actions";
import { ResetPassword } from "./reset-password";

export const metadata = { title: { absolute: "Chapter · DOS Club One" } };

const fmt = (iso: string) => `${formatDay(new Date(`${iso}T00:00:00Z`))} ${new Date(`${iso}T00:00:00Z`).getUTCFullYear()}`;

// Opened from the Chapters list. The canvas has no detail screen, so this shows only what the chapter record holds.
export default async function ChapterPage({ params }: { params: Promise<{ id: string }> }) {
  const me = await requirePageAdmin(["SUPER_ADMIN"]);
  const { id } = await params;
  const c = await getChapter(id, me);
  if (!c) notFound();
  return (
    <>
      <div className="ops-pagehead">
        <div>
          <h1>{c.name}</h1>
          <div style={{ marginTop: 6 }}><StatusBadge status={c.status} /></div>
        </div>
        <Link className="one-btn one-btn-ghost" href="/chapters">Back to Chapters</Link>
      </div>
      <div className="one-card" style={{ maxWidth: 640 }}>
        <dl className="ops-facts">
          <dt>Seats</dt><dd>{c.seats === null ? "No limit" : `${c.seatsUsed} used of ${c.seats}`}</dd>
          {c.kind === "COLLEGE" && (
            <>
              <dt>Term</dt><dd>{fmt(c.startsOn)} – {fmt(c.endsOn)}</dd>
              <dt>College admin</dt><dd>{c.adminName}<br /><span className="one-muted">{c.adminEmail}</span></dd>
              <dt>Payment reference</dt><dd>{c.paymentRef}</dd>
            </>
          )}
        </dl>
        {c.kind === "COLLEGE" && <ChapterActions id={c.id} name={c.name} suspended={c.suspended} />}
        {c.kind === "COLLEGE" && c.adminName && <ResetPassword chapterId={c.id} adminName={c.adminName} />}
      </div>
    </>
  );
}
