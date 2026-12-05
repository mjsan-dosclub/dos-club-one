"use client";
import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { SubscriptionView } from "@/server/chapter-subscription";
import { confirmRenewalAction, saveChoiceAction } from "./actions";

type Choose = NonNullable<SubscriptionView["choose"]>;
const STEP = 20;
const dayYear = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

export function KeepView({ data }: { data: Choose }) {
  const router = useRouter();
  const [picked, setPicked] = useState(() => new Set(data.selected));
  const [q, setQ] = useState("");
  const [tab, setTab] = useState<"all" | "in" | "out">("all");
  const [n, setN] = useState(STEP);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  const hits = useMemo(() => {
    const s = q.trim().toLowerCase();
    return data.rows.filter((r) => (!s || `${r.name} ${r.email}`.toLowerCase().includes(s)) && (tab === "all" || (tab === "in") === picked.has(r.id)));
  }, [data.rows, q, tab, picked]);
  const count = picked.size;
  const toggle = (id: string) => setPicked((p) => { const x = new Set(p); if (x.has(id)) x.delete(id); else x.add(id); return x; });
  const run = (fn: typeof saveChoiceAction, after?: () => void) => start(async () => {
    const r = await fn([...picked]);
    setMsg({ ok: r.ok, text: r.ok ? r.message : r.error });
    if (r.ok) after?.();
  });
  const sum: [string, string][] = [
    ["Current term", `${dayYear(data.currentStart)} to ${dayYear(data.currentEnd)}`], ["New term", `${dayYear(data.newStart)} to ${dayYear(data.newEnd)}`],
    ["Seats now", String(data.seatsNow)], ["Seats after renewal", String(data.seatsAfter)], ["Students now", String(data.students)], ["To keep", `${count} of ${data.toKeep}`],
  ];
  return (
    <>
      <div className="one-card sb-steps" aria-label="Renewal steps">
        <div className="sb-step"><span className="sb-dot sb-dot-on">&#10003;</span><span className="sb-step-t">DOS Club records your payment</span></div>
        <span className="sb-dash">&mdash;</span>
        <div className="sb-step"><span className="sb-dot sb-dot-on">2</span><span className="sb-step-t sb-step-now">Choose students to keep</span></div>
        <span className="sb-dash">&mdash;</span>
        <div className="sb-step"><span className="sb-dot">3</span><span className="sb-step-t sb-step-off">Renewed</span></div>
      </div>
      <div className="cs-gap" />
      <div className="sb-grid">
        <div>
          <div className="one-card sb-choose">
            <div className="sb-title">Choose {data.toKeep} students to keep</div>
            <div className="sb-desc">DOS Club recorded your renewal with {data.seatsAfter} seats. You have {data.students} students, so {data.losing} will lose access on {dayYear(data.newStart)}. Nobody is deactivated until you confirm.</div>
            <div className="sb-filters">
              <input className="cs-search" placeholder="Search by name or email" aria-label="Search by name or email" value={q} onChange={(e) => { setQ(e.target.value); setN(STEP); }} />
              <button type="button" className={`cs-chip${tab === "in" ? " cs-chip-on" : ""}`} onClick={() => { setTab(tab === "in" ? "all" : "in"); setN(STEP); }}>Selected {count}</button>
              <button type="button" className={`cs-chip${tab === "out" ? " cs-chip-on" : ""}`} onClick={() => { setTab(tab === "out" ? "all" : "out"); setN(STEP); }}>Not selected {data.students - count}</button>
            </div>
          </div>
          <div className="cs-gap sb-gap14" />
          <div className="cs-table" role="table" aria-label="Students to keep">
            <div className="cs-row cs-row-keep cs-th" role="row"><div /><div>Student</div><div>Year</div><div>Attended</div><div>Certificates</div><div>Skills added</div></div>
            {hits.length === 0 && <div className="cs-foot"><span>No students match.</span></div>}
            {hits.slice(0, n).map((r) => {
              const on = picked.has(r.id);
              return (
                <div key={r.id} className={`cs-row cs-row-keep${on ? " cs-row-sel" : ""}`} role="row">
                  <div><button type="button" className={`cs-box${on ? " cs-box-on" : ""}`} aria-pressed={on} aria-label={`Keep ${r.name}`} onClick={() => toggle(r.id)}>{on ? "✓" : ""}</button></div>
                  <div><div className="sb-name">{r.name}</div><div className="sb-email">{r.email}</div></div>
                  <div>{r.year ?? "—"}</div>
                  <div>{r.attended == null ? <span className="cs-dim">Not yet joined</span> : r.held === 0 ? <span className="cs-dim">No sessions yet</span> : <>{r.attended} of {r.held} &middot; {r.percent}%</>}</div>
                  <div>{r.certificates}</div>
                  <div>{r.skills ?? "—"}</div>
                </div>
              );
            })}
            <div className="cs-foot">
              <span>Showing {Math.min(n, hits.length)} of {hits.length}</span>
              {hits.length > n && <button type="button" className="one-btn one-btn-ghost" onClick={() => setN(n + STEP)}>Load 20 more</button>}
            </div>
          </div>
        </div>
        <div>
          <div className="one-card sb-sum">
            <div className="one-eyebrow">Renewal summary</div>
            {sum.map(([k, v]) => <div key={k} className="sb-line"><span className="sb-k">{k}</span><span className="sb-v">{v}</span></div>)}
            {msg && <div className={msg.ok ? "sb-ok" : "one-error"} role={msg.ok ? "status" : "alert"}>{msg.text}</div>}
            <div className="sb-btns">
              <button type="button" className="one-btn one-btn-ghost" disabled={pending} onClick={() => run(saveChoiceAction)}>Save my choice</button>
              <button type="button" className="one-btn" disabled={pending || count !== data.toKeep} onClick={() => run(confirmRenewalAction, () => router.refresh())}>Confirm renewal</button>
            </div>
            <div className="sb-hint">Selected students keep access. Others show as expired and can renew on their own. You can change your choice until the end date.</div>
          </div>
          <div className="cs-gap sb-gap14" />
          <div className="one-notice one-notice-warn">
            <div className="one-notice-icon" aria-hidden="true">!</div>
            <div><b>Students not kept</b><span>Their account shows as expired with an option to renew their membership. They keep their certificates and Passport.</span></div>
          </div>
        </div>
      </div>
    </>
  );
}
