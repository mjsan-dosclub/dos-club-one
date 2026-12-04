import { notFound } from "next/navigation";
import { todayInIndia } from "@/lib/chapter";
import { getChapter } from "@/server/chapters";
import { requirePageAdmin } from "@/server/page-auth";
import { EditChapterForm } from "./edit-chapter-form";
import { EditCommonChapterForm } from "./edit-common-form";

export const metadata = { title: { absolute: "Edit chapter · DOS Club One" } };

export default async function EditChapterPage({ params }: { params: Promise<{ id: string }> }) {
  const me = await requirePageAdmin(["SUPER_ADMIN"]);
  const { id } = await params;
  const c = await getChapter(id, me);
  if (!c) notFound();
  if (c.kind === "COMMON") {
    return (
      <>
        <div className="ops-pagehead">
          <div>
            <h1>Edit chapter</h1>
            <div className="one-sub" style={{ marginTop: 4 }}>{c.name}. Only the additional email can change.</div>
          </div>
        </div>
        <EditCommonChapterForm defaultEmail={c.extraEmail ?? ""} />
      </>
    );
  }
  const started = todayInIndia() >= c.startsOn; // by date, so a suspended chapter that has not started can still move its start
  return (
    <>
      <div className="ops-pagehead">
        <div>
          <h1>Edit chapter</h1>
          <div className="one-sub" style={{ marginTop: 4 }}>{c.name}. Fields marked * are required.</div>
        </div>
      </div>
      <EditChapterForm id={c.id} seatsUsed={c.seatsUsed} startLocked={started} defaults={{ collegeName: c.name, website: c.website ?? "", seats: String(c.seats ?? ""), startsOn: c.startsOn, adminName: c.adminName ?? "", extraEmail: c.extraEmail ?? "", paymentRef: c.paymentRef ?? "" }} adminEmail={c.adminEmail ?? ""} />
    </>
  );
}
