import { notFound } from "next/navigation";
import { FlashNotice } from "@/components/admin/chrome";
import { HttpError } from "@/server/http";
import { requirePageAdmin } from "@/server/page-auth";
import { getHackathon } from "@/server/hackathons";
import { PageHead } from "../../../events/ui";
import { HackathonForm } from "../../hackathon-form";

export const metadata = { title: { absolute: "Hackathon · DOS Club One" } };

// An approved or hidden event: correct it, hide it, or (when hidden) send it back to review.
export default async function HackathonPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ saved?: string }> }) {
  const me = await requirePageAdmin(["SUPER_ADMIN"]);
  const { id } = await params;
  const { saved } = await searchParams;
  const ev = await getHackathon(me, id).catch((e) => { if (e instanceof HttpError) return null; throw e; });
  if (!ev) notFound();
  return (
    <>
      <PageHead title={ev.title} sub={ev.state === "APPROVED" ? "Published event." : ev.state === "HIDDEN" ? "Hidden: students do not see this event." : "Waiting in the review queue."} />
      <FlashNotice text={saved === "saved" ? "Changes saved." : null} dismissHref={`/hackathons/events/${id}`} />
      <div className="one-card" style={{ maxWidth: 820 }}>
        <HackathonForm key={ev.id} initial={ev} mode={ev.state === "APPROVED" ? "approved" : ev.state === "HIDDEN" ? "hidden" : "review"} />
      </div>
    </>
  );
}
