import Link from "next/link";
import type { StudentPreviewData } from "@/server/student-admin";

const TONE: Record<string, string> = { primary: "one-badge-ok", accent: "one-badge-info", deep: "one-badge-warn", muted: "one-badge-muted" };
const Row = ({ k, children }: { k: string; children: React.ReactNode }) => <div className="stp-row"><span className="stp-k">{k}</span><span className="stp-v">{children}</span></div>;

/** The right-hand panel on a chapter's Students list (board 103 A). */
export function StudentPreview({ s, closeHref }: { s: NonNullable<StudentPreviewData>; closeHref: string }) {
  return (
    <aside className="pv" aria-label={`Preview of ${s.name}`}>
      <div className="pv-top">
        <div>
          <h2 className="pv-name">{s.name}</h2>
          <div className="pv-email">{s.email}</div>
        </div>
        <Link className="pv-x" href={closeHref} aria-label="Close preview">&times;</Link>
      </div>
      <div className="pv-meta">
        <span className={`one-badge ${TONE[s.statusColor ?? ""] ?? "one-badge-muted"}`}>{s.status}</span>
        <Link className="sl-link" href={`/chapters/${s.chapterId}`}>{s.chapter}</Link>
      </div>
      <div className="pv-rows">
        <Row k="Code">{s.code}</Row><Row k="Phone">{s.phone}</Row><Row k="Department">{s.department}</Row><Row k="Grad. year">{s.graduationYear}</Row>
        <Row k="Attended">{s.attended ?? "—"}</Row><Row k="Certificates">{s.certificates ?? "—"}</Row>
      </div>
      <div className="pv-btns">
        <Link className="one-btn one-btn-ghost" href={closeHref}>Close</Link>
        <Link className="one-btn" href={`/students/${s.code}`}>Open full profile</Link>
      </div>
    </aside>
  );
}
