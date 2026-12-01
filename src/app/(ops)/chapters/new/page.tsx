import { requirePageAdmin } from "@/server/page-auth";
import { CreateChapterForm } from "./create-chapter-form";

export const metadata = { title: { absolute: "Create chapter · DOS Club One" } };

export default async function NewChapterPage() {
  await requirePageAdmin(["SUPER_ADMIN"]);
  return (
    <>
      <div className="ops-pagehead">
        <div>
          <h1>Create chapter</h1>
          <div className="one-sub" style={{ marginTop: 4 }}>Fields marked * are required.</div>
        </div>
      </div>
      <CreateChapterForm />
    </>
  );
}
