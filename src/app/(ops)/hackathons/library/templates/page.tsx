import Link from "next/link";
import { requirePageAdmin } from "@/server/page-auth";
import { LIBRARY_TYPES } from "@/lib/validation/library";
import { PageHead } from "../../../events/ui";
import { TemplateDownload } from "./template-download";

export const metadata = { title: { absolute: "Library templates · DOS Club One" } };

export default async function TemplatesPage() {
  await requirePageAdmin(["SUPER_ADMIN"]);
  const list = Object.values(LIBRARY_TYPES).filter((t) => t.template);
  return (
    <>
      <PageHead title="Library templates" sub="Fill one in, then add it on the Member library page. The email column links each row to a member." />
      <p><Link href="/hackathons/library" className="one-btn one-btn-ghost">Back to Member library</Link></p>
      <div style={{ display: "grid", gap: 8 }}>
        {list.map((t) => (
          <div key={t.template} className="one-card" style={{ display: "flex", justifyContent: "space-between", gap: 12, alignItems: "center" }}>
            <div><b>{t.label}</b> <span className="one-mono">{t.template}</span><div className="one-help">{t.use}. Columns: <span className="one-mono">{t.columns.join(", ")}</span></div></div>
            <TemplateDownload fileName={t.template!} columns={[...t.columns]} />
          </div>
        ))}
      </div>
    </>
  );
}
