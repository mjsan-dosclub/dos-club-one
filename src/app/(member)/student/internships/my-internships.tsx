"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
import { api, downloadGet } from "@/components/api";
import { DialogCard } from "@/components/admin/dialog-card";
import { EmptyState } from "@/components/states";
import { useToast } from "@/components/toast";
import type { StudentProgram } from "@/server/internships";

const kb = (n: number) => (n < 1024 * 1024 ? `${Math.max(1, Math.round(n / 1024))} KB` : `${(n / 1024 / 1024).toFixed(1)} MB`);
const weekday = (iso: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-GB", { weekday: "long", timeZone: "UTC" });
const PILL: Record<string, [string, string]> = {
  accepted: ["Reviewed", "one-badge-info"], submitted: ["Submitted", "one-badge-ok"], revision: ["Needs revision", "one-badge-danger"], missing: ["Missing", "one-badge-danger"],
};

/** Internships (board 47): the current assignment with its weekly reports, and what happens when it finishes. */
export function MyInternships({ programs, accept, maxMb }: { programs: StudentProgram[]; accept: string; maxMb: number }) {
  if (programs.length === 0)
    return <EmptyState title="No internship assigned yet" body="When the DOS Club team assigns you to an international internship, it appears here with its details and weekly report upload." />;
  return (
    <div className="ip-stack">
      {programs.map((p) => <Program key={p.assignmentId} p={p} accept={accept} maxMb={maxMb} />)}
    </div>
  );
}

function Program({ p, accept, maxMb }: { p: StudentProgram; accept: string; maxMb: number }) {
  const g = p.program;
  const [week, setWeek] = useState<number | null>(null);
  const now = p.currentWeek;
  const shown = p.grid.cells.filter((c) => c.weekNo <= Math.max(now, 1) && g.startDate).reverse();
  const canUpload = (n: number) => p.openWeeks.includes(n) && p.reports.find((r) => r.weekNo === n)?.status !== "ACCEPTED";
  const target = shown.find((c) => c.weekNo === now && canUpload(c.weekNo)) ?? shown.find((c) => canUpload(c.weekNo));
  return (
    <div className="m-cols ip-cols" data-testid="my-program">
      <section className="one-card" aria-labelledby={`ip-${p.assignmentId}`}>
        <span className="one-eyebrow">Current assignment</span>
        <h2 id={`ip-${p.assignmentId}`} className="ip-title">{g.title} · {g.companyName}</h2>
        <div className="one-sub">{g.startDate ? (now > 0 ? `Week ${now} of ${g.weeks}` : `Starts ${g.startDate}`) : "Start date to be announced"} · Mentor: {g.mentorName || "Not set"}</div>
        <div className="ip-meter"><div className="meter" role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={g.weeks ? Math.round((now / g.weeks) * 100) : 0} aria-label="Progress"><span style={{ width: `${g.weeks ? Math.round((now / g.weeks) * 100) : 0}%` }} /></div></div>
        <h3 className="ip-sub-t">Weekly reports</h3>
        {!g.startDate && <div className="ip-row"><span>Uploads open once your coordinator sets the start date.</span></div>}
        {shown.map((c) => {
          const r = p.reports.find((x) => x.weekNo === c.weekNo);
          const [pt, pc] = c.state === "upcoming" ? [c.due ? `Due ${weekday(c.due)}` : "Upcoming", "one-badge-warn"] : PILL[c.state]!;
          return (
            <div key={c.weekNo} data-testid={`my-week-${c.weekNo}`}>
              <div className="ip-row">
                <span>Week {c.weekNo}</span>
                <span className="ip-row-r">
                  {r && <button type="button" className="ip-link" onClick={() => downloadGet(`/api/student/me/internship-reports/${r.id}`, r.fileName)}>{r.fileName} ({kb(r.sizeBytes)})</button>}
                  {canUpload(c.weekNo) && c !== target && <button type="button" className="one-btn one-btn-ghost" onClick={() => setWeek(c.weekNo)}>{r ? "Replace" : "Upload"}</button>}
                  <span className={`one-badge ${pc}`}>{pt}</span>
                </span>
              </div>
              {r?.reviewNote && <div className="ip-feedback" data-testid="review-feedback"><strong>Coordinator feedback:</strong> {r.reviewNote}</div>}
            </div>
          );
        })}
        {target && <div className="ip-submit"><button type="button" className="one-btn" onClick={() => setWeek(target.weekNo)}>Submit week {target.weekNo} report</button></div>}
      </section>
      <section className="one-card">
        <span className="one-eyebrow">When you finish</span>
        <div className="one-sub ip-finish">A completed internship adds to your profile and suggests the skills it used.</div>
      </section>
      {week !== null && <UploadDialog assignmentId={p.assignmentId} weekNo={week} accept={accept} maxMb={maxMb} onClose={() => setWeek(null)} />}
    </div>
  );
}

function UploadDialog({ assignmentId, weekNo, accept, maxMb, onClose }: { assignmentId: string; weekNo: number; accept: string; maxMb: number; onClose: () => void }) {
  const router = useRouter();
  const toast = useToast();
  const fileRef = useRef<HTMLInputElement>(null);
  const [note, setNote] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const file = fileRef.current?.files?.[0];
    if (!file) return setErr("Choose a file to upload");
    if (file.size > maxMb * 1024 * 1024) return setErr(`Report must be ${maxMb} MB or smaller`);
    const form = new FormData();
    form.set("weekNo", String(weekNo));
    form.set("note", note);
    form.set("file", file);
    setBusy(true);
    const r = await api<{ late: boolean }>(`/api/student/me/internships/${assignmentId}/reports`, { form });
    setBusy(false);
    if (!r.ok) return setErr(r.error);
    toast({ message: `Week ${weekNo} report submitted${r.data.late ? " (after the due date)" : ""}` });
    onClose();
    router.refresh();
  }

  return (
    <DialogCard open onOpenChange={(o) => !o && onClose()} title={`Week ${weekNo} report`} sub={`PDF, Word, Excel, PowerPoint, CSV, TXT, RTF or OpenDocument · up to ${maxMb} MB · no ZIP or compressed files.`}>
      <form onSubmit={submit} noValidate aria-label={`Upload week ${weekNo} report`} className="ip-form">
        {err && <div role="alert" className="one-error">{err}</div>}
        <div className="ap-field"><label htmlFor={`rf-${weekNo}`}>Report file<span className="cf-req" aria-hidden="true"> *</span></label><input id={`rf-${weekNo}`} ref={fileRef} type="file" className="cf-input" accept={accept} /></div>
        <div className="ap-field"><label htmlFor={`rn-${weekNo}`}>Note for your coordinator<span className="ip-opt"> optional</span></label><textarea id={`rn-${weekNo}`} className="cf-input" rows={2} maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} /></div>
        <div className="dc-btns">
          <button type="submit" className="one-btn" disabled={busy}>{busy ? "Uploading…" : "Submit report"}</button>
          <button type="button" className="one-btn one-btn-ghost" onClick={onClose}>Cancel</button>
        </div>
      </form>
    </DialogCard>
  );
}
