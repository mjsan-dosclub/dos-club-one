import Link from "next/link";
import { EMAIL_CATALOG } from "@/server/email/catalog";
import { requirePageAdmin } from "@/server/page-auth";

export const metadata = { title: { absolute: "Email templates · DOS Club One" } };

export default async function EmailTemplatesPage() {
  await requirePageAdmin(["SUPER_ADMIN"]);
  return (
    <>
      <div className="ops-pagehead">
        <div>
          <h1>Email templates</h1>
          <div className="one-sub" style={{ marginTop: 4 }}>Every email One sends, when it is sent and who gets it. Preview shows it with made-up sample data, never a real person.</div>
        </div>
      </div>
      <div className="ops-table" role="table" aria-label="Email templates">
        <div className="em-row ops-head" role="row"><div role="columnheader">Template</div><div role="columnheader">When it is sent</div><div role="columnheader">Who gets it</div><div role="columnheader">Preview</div></div>
        {EMAIL_CATALOG.length === 0 && <div className="ops-empty" role="row">No email templates.</div>}
        {EMAIL_CATALOG.map((t) => (
          <div className="em-row" role="row" key={t.id}>
            <div role="cell"><b>{t.name}</b></div>
            <div role="cell">{t.when}</div>
            <div role="cell">{t.who}</div>
            <div role="cell" className="em-links">
              {t.variants.map((v, i) => <Link key={v.label} className="one-btn one-btn-link" href={`/platform/email-templates/${t.id}?v=${i}`} aria-label={`Preview ${t.name}: ${v.label}`}>{t.variants.length === 1 ? "Preview" : v.label}</Link>)}
            </div>
          </div>
        ))}
      </div>
    </>
  );
}
