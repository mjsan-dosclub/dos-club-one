import Link from "next/link";

export default function StudentNotFound() {
  return (
    <div className="sl-card sl-state">
      <div className="one-eyebrow">Not found</div>
      <div className="sl-state-t">We could not find this student</div>
      <div className="sl-sub">The code may be wrong, or the student was removed. Go back to Students.</div>
      <div className="sl-state-btn"><Link className="one-btn" href="/students">Back to Students</Link></div>
    </div>
  );
}
