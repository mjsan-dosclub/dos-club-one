import Link from "next/link";
import { notFound } from "next/navigation";
import { findTemplate } from "@/server/email/catalog";
import { requirePageAdmin } from "@/server/page-auth";

export const metadata = { title: { absolute: "Email preview · DOS Club One" } };

export default async function EmailPreviewPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ v?: string }> }) {
  await requirePageAdmin(["SUPER_ADMIN"]);
  const { id } = await params;
  const row = findTemplate(id);
  if (!row) notFound();
  const n = Number((await searchParams).v);
  const index = Number.isInteger(n) && n >= 0 && n < row.variants.length ? n : 0;
  const variant = row.variants[index]!;
  const email = variant.build();
  return (
    <>
      <div className="ops-pagehead">
        <div>
          <h1>{row.name}</h1>
          <div className="one-sub" style={{ marginTop: 4 }}>{row.when} Sent to: {row.who} Sample data only.</div>
        </div>
        <Link className="one-btn one-btn-ghost" href="/platform/email-templates">All email templates</Link>
      </div>
      {row.variants.length > 1 && (
        <div className="cs-filters" role="navigation" aria-label="Versions">
          {row.variants.map((v, i) => <Link key={v.label} href={`/platform/email-templates/${row.id}?v=${i}`} className={`cs-chip${i === index ? " cs-chip-on" : ""}`} aria-current={i === index ? "true" : undefined}>{v.label}</Link>)}
        </div>
      )}
      <div className="one-card em-meta">
        <div><span className="one-eyebrow">Subject</span><div className="em-subject">{email.subject}</div></div>
        <div><span className="one-eyebrow">Preview text</span><div>{email.preheader}</div></div>
      </div>
      <iframe className="em-frame" title={`Preview of ${row.name}`} sandbox="" srcDoc={email.html} />
      <details className="em-text">
        <summary>Plain-text version</summary>
        <pre>{email.text}</pre>
      </details>
    </>
  );
}
