import { notFound } from "next/navigation";
import { Breadcrumb, EventTabs } from "@/components/admin/chrome";
import { getEvent } from "@/server/events";
import { getHallOfFame, AWARDS, type AwardKey } from "@/server/hall-of-fame";
import { HttpError } from "@/server/http";
import { requirePageAdmin } from "@/server/page-auth";
import { PageHead } from "../../ui";
import { AwardCard } from "./award-card";

export const metadata = { title: { absolute: "Hall of fame · DOS Club One" } };

const HELP: Record<AwardKey, string> = {
  first_to_register: "Suggested from the earliest registration. Registrations you added from the admin are not counted.",
  stayed_longest: "Suggested from the Zoom attendance report (longest combined time on the call).",
  most_interactive: "Zoom does not report chat or questions, so choose this student yourself.",
};

export default async function HallOfFamePage({ params }: { params: Promise<{ id: string }> }) {
  const me = await requirePageAdmin(["SUPER_ADMIN"]);
  const { id } = await params;
  if (!/^[1-9]\d{0,9}$/.test(id) || Number(id) > 2147483647) notFound();
  let h;
  try { h = await getHallOfFame(Number(id), me); } catch (e) { if (e instanceof HttpError && e.status === 404) notFound(); throw e; }
  const ev = await getEvent(Number(id), me);
  return (
    <>
      <Breadcrumb items={[["Past events", "/events/past"], ["Hall of fame"]]} />
      <PageHead title={ev ? `Episode ${ev.episode_number} · Hall of fame` : "Hall of fame"} sub="Three students are celebrated for each episode. Pick each student, add their photo, and confirm they agreed before showing them on the website." />
      <EventTabs id={id} active="hall" reviewCount={0} />
      {(Object.keys(AWARDS) as AwardKey[]).map((k) => (
        <AwardCard key={k} episodeId={Number(id)} award={k} name={AWARDS[k]} help={HELP[k]} saved={h.awards.find((a) => a.award === k) ?? null} suggestion={h.suggestions[k]} attendees={h.attendees} />
      ))}
    </>
  );
}
