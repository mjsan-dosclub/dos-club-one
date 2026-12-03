import { requirePageAdmin } from "@/server/page-auth";
import { PageHead } from "../../../events/ui";
import { BulkForm } from "../../bulk-form";

export const metadata = { title: { absolute: "Bulk upload · DOS Club One" } };

export default async function BulkPage() {
  await requirePageAdmin(["SUPER_ADMIN"]);
  return (
    <>
      <PageHead title="Bulk upload" sub="Add many hackathons at once from a CSV file." />
      <BulkForm />
    </>
  );
}
