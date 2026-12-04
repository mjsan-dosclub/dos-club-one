import { requireCollegeAdmin } from "@/server/page-auth";
import { listSeats } from "@/server/seats";
import { ImportFlow } from "./import-flow";

export const metadata = { title: { absolute: "Import students · DOS Club One" } };

export default async function ImportPage() {
  const me = await requireCollegeAdmin();
  const { summary } = await listSeats(me);
  const ended = ["grace", "expired", "suspended"].includes(summary.status.kind);
  return <ImportFlow chapterName={summary.chapterName} seats={summary.seats} used={summary.used} free={ended ? 0 : Math.max(0, summary.seats - summary.used)} />;
}
