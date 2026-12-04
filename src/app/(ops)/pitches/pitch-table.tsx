import Link from "next/link";
import { PITCH_STATUS_LABEL } from "@/lib/validation/pitch";
import type { PitchRow } from "@/server/pitches";
import { TrashButton } from "./pitch-controls";

const PILL: Record<PitchRow["status"], string> = { new: "one-badge-info", contacted: "one-badge-warn", scheduled: "one-badge-ok", declined: "one-badge-chip" };

/** The enquiries table as board 30 draws it. */
export function PitchTable({ rows, startIndex, empty }: { rows: PitchRow[]; startIndex: number; empty: string }) {
  return (
    <div className="pt-table" role="table" aria-label="Speaker pitches">
      <div className="pt-th" role="row"><div>S.No.</div><div>Full name</div><div>Role and company</div><div>Domain</div><div>Status</div><div>Actions</div></div>
      {rows.length === 0 && <div className="pt-empty">{empty}</div>}
      {rows.map((r, i) => (
        <div key={r.id} className="pt-row" role="row">
          <div>{startIndex + i + 1}</div>
          <div><b>{r.name}</b></div>
          <div>{r.speaker_role || r.company ? [r.speaker_role, r.company].filter(Boolean).join(", ") : r.role_company}</div>
          <div>{r.domain_label ?? "—"}</div>
          <div><span className={`pt-pill one-badge ${PILL[r.status]}`}>{PITCH_STATUS_LABEL[r.status]}</span></div>
          <div className="pt-row-actions"><Link className="one-btn one-btn-ghost pt-btn" href={`/pitches?open=${r.id}`}>Open</Link><TrashButton id={r.id} link /></div>
        </div>
      ))}
    </div>
  );
}
