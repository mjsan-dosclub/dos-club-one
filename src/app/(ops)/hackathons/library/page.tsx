import Link from "next/link";
import { DataTable } from "@/components/admin/data-table";
import { db } from "@/lib/db";
import { LIBRARY_TYPES } from "@/lib/validation/library";
import { requirePageAdmin } from "@/server/page-auth";
import { libraryUses, listLibraryFiles } from "@/server/library";
import { PageHead } from "../../events/ui";
import { AddFilesForm, RemoveButton, UseToggle } from "./library-ui";

export const metadata = { title: { absolute: "Member library · DOS Club One" } };
const kb = (n: number) => (n < 1024 * 1024 ? `${Math.max(1, Math.round(n / 1024))} KB` : `${(n / 1024 / 1024).toFixed(1)} MB`);

export default async function LibraryPage() {
  const me = await requirePageAdmin(["SUPER_ADMIN"]);
  const [files, uses, chapters] = await Promise.all([listLibraryFiles(me), libraryUses(me), db.chapter.findMany({ where: { deletedAt: null }, orderBy: { name: "asc" }, select: { id: true, name: true } })]);
  return (
    <>
      <PageHead title="Member knowledge library" sub="Files about members and the club, kept private and used only with consent." />
      <p><Link href="/hackathons/library/templates" className="one-btn one-btn-ghost">Download templates</Link></p>
      <div className="lb-grid">
        <AddFilesForm chapters={chapters} />
        <div className="one-card lb-uses">
          <h2>What the library powers</h2>
          <p className="one-help">Turn a use off and nothing reads the files for it. Nothing is sent to a model in this release.</p>
          {uses.map((u) => <UseToggle key={u.key} k={u.key} label={u.label} hint={u.hint} enabled={u.enabled} />)}
        </div>
      </div>
      <div className="one-card lb-grid-card" style={{ marginBottom: 16, padding: 22 }}>
        <h2 style={{ fontSize: 16, fontWeight: 600, margin: "0 0 10px" }}>File types</h2>
        <ul className="lb-types">{Object.values(LIBRARY_TYPES).map((t) => <li key={t.label}><b>{t.label}</b>{t.hint}</li>)}</ul>
      </div>
      <h2 className="lb-h">Stored files</h2>
      <DataTable
        caption="Stored files"
        rows={files}
        getKey={(f) => f.id} base="/hackathons/library" q={{}}
        empty="No files yet. Add the first one above."
        columns={[
          { header: "File", width: "2fr", render: (f) => <><b>{f.label ?? f.fileName}</b><div className="one-help">{f.fileName} · {kb(f.sizeBytes)}</div></> },
          { header: "Type", render: (f) => f.typeLabel },
          { header: "Chapter", render: (f) => f.chapter ?? "All chapters" },
          { header: "Rows / matched", render: (f) => (f.rows === null ? "—" : `${f.rows}${f.linked === null ? "" : ` / ${f.linked} members`}`) },
          { header: "Consent", render: (f) => (f.consent ? "Yes" : "No, not used") },
          { header: "Added", render: (f) => new Date(f.createdAt).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" }) },
          { header: "", render: (f) => <><a className="one-btn one-btn-ghost" href={`/api/library/${f.id}/download`}>Download</a> <RemoveButton id={f.id} name={f.fileName} /></> },
        ]}
      />
    </>
  );
}
