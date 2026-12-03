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
      <div className="dt">
        <div className="dt-row dt-head" style={{ gridTemplateColumns: "1.4fr 1.4fr 2.6fr 1.5fr .8fr" }}><div>Type</div><div>File</div><div>Columns</div><div>Use</div><div /></div>
        {list.map((t) => (
          <div key={t.template} className="dt-row" style={{ gridTemplateColumns: "1.4fr 1.4fr 2.6fr 1.5fr .8fr" }}>
            <div><b>{t.label}</b></div>
            <div><span className="one-mono">{t.template}</span></div>
            <div>{t.columns.join(", ")}</div>
            <div>{t.use}</div>
            <div><TemplateDownload fileName={t.template!} columns={[...t.columns]} /></div>
          </div>
        ))}
      </div>
    </>
  );
}
