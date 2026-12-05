import { notFound } from "next/navigation";
import { todayInIndia } from "@/lib/chapter";
import { HttpError } from "@/server/http";
import { renewalForm } from "@/server/chapter-renewals";
import { requirePageAdmin } from "@/server/page-auth";
import { PageHead } from "../../events/ui";
import { AllowForm, ExtendForm, RecordForm, SuspendForm } from "./forms";

export const metadata = { title: { absolute: "Renewal actions · DOS Club One" } };

export default async function RenewalActionsPage({ params }: { params: Promise<{ id: string }> }) {
  const me = await requirePageAdmin(["SUPER_ADMIN"]);
  const { id } = await params;
  const f = await renewalForm(me, id).catch((e) => { if (e instanceof HttpError && e.status === 404) notFound(); throw e; });
  const p = { id: f.id, name: f.name, seats: f.seats, seatsUsed: f.seatsUsed, defaultStart: f.defaultStart, defaultEnd: f.defaultEnd, price: f.studyingPrice, today: todayInIndia(), suspended: f.suspended };
  return (
    <>
      <PageHead title="Renewal actions on a chapter" sub="Open from the chapter page or the Renew button on the renewals list." />
      <div className="cr-grid">
        <RecordForm {...p} />
        <div className="cr-col">
          <ExtendForm {...p} />
          <AllowForm {...p} />
          <SuspendForm {...p} />
        </div>
      </div>
    </>
  );
}
