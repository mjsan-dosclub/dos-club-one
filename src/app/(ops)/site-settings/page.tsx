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
      <PageHead title="Site settings" sub="Numbers shown on the public website." />
      <StatsForm initial={stats} />
    </>
  );
}
