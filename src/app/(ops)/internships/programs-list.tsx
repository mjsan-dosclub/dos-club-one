"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Modal } from "@/components/modal";
import { EmptyState } from "@/components/states";
import { useToast } from "@/components/toast";
import { EMPTY_PROGRAM, ProgramForm } from "@/components/internship/program-form";
import { MODE_LABEL, PROGRAM_STATUS_LABEL } from "@/lib/validation/internship";

type Program = {
  id: string; code: string; companyName: string; title: string; country: string; city: string | null; workMode: string; status: string;
  seats: number; assigned: number; weeks: number; durationValue: number; durationUnit: string; startDate: string | null; endDate: string | null; compliance: number | null; pendingReviews: number;
};

export const STATUS_TONE: Record<string, string> = { DRAFT: "tone-muted", OPEN: "tone-accent", ONGOING: "tone-primary", COMPLETED: "tone-deep", CANCELLED: "tone-muted" };

export function ProgramsList({ programs, editable }: { programs: Program[]; editable: boolean }) {
  const router = useRouter();
  const toast = useToast();
  const [creating, setCreating] = useState(false);
  const [filter, setFilter] = useState("");
  const shown = filter ? programs.filter((p) => p.status === filter) : programs;

  return (
    <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: "1rem" }}>
      <div className="ops-pagehead" style={{ marginBottom: 0 }}>
        <div className="field" style={{ flex: "0 1 14rem" }}>
          <label className="label" htmlFor="int-filter">Status</label>
          <select id="int-filter" className="select" value={filter} onChange={(e) => setFilter(e.target.value)}>
            <option value="">All programs</option>
            {Object.entries(PROGRAM_STATUS_LABEL).map(([k, l]) => (<option key={k} value={k}>{l}</option>))}
          </select>
        </div>
        {editable && <button type="button" className="one-btn one-btn-primary" onClick={() => setCreating(true)}>New program</button>}
      </div>

      {shown.length === 0 ? (
        <EmptyState title={programs.length ? "No programs with this status" : "No internship programs yet"} body={editable ? "Add the client's internship: company, description, number of resources and duration." : undefined} />
      ) : (
        <div className="ops-table" data-testid="program-list">
          <div className="ops-row ops-head ops-prog"><div>Program</div><div>Status</div><div>Duration</div><div>Assigned</div><div>Reports</div><div /></div>
          {shown.map((p) => (
            <div key={p.id} className="ops-row ops-prog">
              <div><b>{p.title}</b><div className="one-muted" style={{ fontSize: 12 }}><span className="one-mono">{p.code}</span> · {p.companyName} · {[p.city, p.country].filter(Boolean).join(", ")} · {MODE_LABEL[p.workMode as keyof typeof MODE_LABEL]}</div></div>
              <div><span className={`one-badge ${p.status === "ONGOING" || p.status === "OPEN" ? "" : p.status === "CANCELLED" ? "one-badge-danger" : "one-badge-muted"}`}>{PROGRAM_STATUS_LABEL[p.status as keyof typeof PROGRAM_STATUS_LABEL]}</span></div>
              <div>{p.durationValue} {p.durationUnit === "WEEKS" ? "week(s)" : "day(s)"}{p.startDate ? <div className="one-muted" style={{ fontSize: 12 }}>{p.startDate} → {p.endDate}</div> : <div className="one-muted" style={{ fontSize: 12 }}>Start date not set</div>}</div>
              <div>{p.assigned} / {p.seats}</div>
              <div>
                {p.pendingReviews > 0 ? <span className="one-badge one-badge-warn">{p.pendingReviews} to review</span> : p.compliance !== null ? <span className="one-badge">{p.compliance}% in</span> : <span className="one-muted">—</span>}
              </div>
              <div><Link href={`/internships/${p.id}`} className="one-btn one-btn-ghost">Open</Link></div>
            </div>
          ))}
        </div>
      )}

      {creating && (
        <Modal open wide onOpenChange={(o) => !o && setCreating(false)} title="New internship program" description="Basic information from the client. You'll assign students next.">
          <ProgramForm
            initial={EMPTY_PROGRAM}
            onCancel={() => setCreating(false)}
            onDone={(id) => {
              toast({ message: "Program created" });
              router.push(`/internships/${id}`);
            }}
          />
        </Modal>
      )}
    </div>
  );
}
