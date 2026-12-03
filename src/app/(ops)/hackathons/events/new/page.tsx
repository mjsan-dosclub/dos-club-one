import Link from "next/link";
import { requirePageAdmin } from "@/server/page-auth";
import { PageHead } from "../../../events/ui";
import { HackathonForm } from "../../hackathon-form";

export const metadata = { title: { absolute: "Add hackathon · DOS Club One" } };

export default async function AddHackathonPage() {
  await requirePageAdmin(["SUPER_ADMIN"]);
  return (
    <>
      <PageHead title="Add hackathon manually" sub="Goes to the review queue first. Nothing is published until approved.">
        <Link className="one-btn one-btn-ghost" href="/hackathons/events/bulk">Bulk upload</Link>
      </PageHead>
      <div className="one-card" style={{ maxWidth: 820 }}><HackathonForm mode="add" /></div>
    </>
  );
}
