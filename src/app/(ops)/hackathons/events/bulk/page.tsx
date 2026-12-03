import { requirePageAdmin } from "@/server/page-auth";
import { BulkForm } from "../../bulk-form";

export const metadata = { title: { absolute: "Bulk upload · DOS Club One" } };

export default async function BulkPage() {
  await requirePageAdmin(["SUPER_ADMIN"]);
  return <BulkForm />;
}
