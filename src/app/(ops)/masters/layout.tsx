import { MASTER_LABELS } from "@/lib/validation/masters";
import { requirePageAdmin } from "@/server/page-auth";
import { masterOverview } from "@/server/masters";
import { MasterNav } from "./tabs";

// Masters (board 82): overview cards that double as the way between masters, then the table. Degree links (board 83) keeps a plain row of tabs.
export default async function MastersLayout({ children }: LayoutProps<"/masters">) {
  await requirePageAdmin();
  const overview = (await masterOverview()).map((o) => ({ ...o, label: MASTER_LABELS[o.type].plural }));
  return (
    <div className="m-skills ms">
      <div className="ms-head"><h1>Masters</h1><p>Lookup values used by student records. A value that is in use cannot be deleted, only deactivated.</p></div>
      <MasterNav overview={overview} />
      <div className="ms-body">{children}</div>
    </div>
  );
}
