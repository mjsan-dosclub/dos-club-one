import { getClubStats } from "@/server/site-settings";
import { requirePageAdmin } from "@/server/page-auth";
import { PageHead } from "../events/ui";
import { StatsForm } from "./stats-form";

export const metadata = { title: { absolute: "Site settings · DOS Club One" } };

export default async function SiteSettingsPage() {
  const me = await requirePageAdmin(["SUPER_ADMIN"]);
  const stats = await getClubStats(me);
  return (
    <>
      <PageHead title="Site settings" sub="Club numbers shown on the home page and the Speak at OSF page. The first one also appears under the home page headline." />
      <StatsForm initial={stats} />
      <section className="one-card m-gap" style={{ maxWidth: 760 }}>
        <h3>Computed automatically</h3>
        <p>Episodes shipped, upcoming episodes, speakers, returning speakers and per-domain counts are calculated from episodes and speakers. Test events are left out.</p>
      </section>
    </>
  );
}
