"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";

type Props = { state: string; reason: string; hackathon: string; states: [string, string][]; reasons: [string, string][]; hackathons: { id: string; title: string }[] };

// One filter card (canvas 75). Choices apply on the server and stay in the URL; the list reloads as soon as a select changes.
export function ReportFilters({ state, reason, hackathon, states, reasons, hackathons }: Props) {
  const router = useRouter();
  const go = (next: Record<string, string>) => {
    const p = new URLSearchParams(Object.entries({ state, reason, hackathon, ...next }).filter((e) => e[1]));
    router.replace(`/hackathons/reports${p.size ? `?${p}` : ""}`);
  };
  return (
    <form className="one-card rep-filters" role="search" aria-label="Filter reports" onSubmit={(e) => e.preventDefault()}>
      <div><label htmlFor="rf-state">Status</label><select id="rf-state" className="rep-select" value={state} onChange={(e) => go({ state: e.target.value })}><option value="">All</option>{states.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></div>
      <div><label htmlFor="rf-reason">Reason</label><select id="rf-reason" className="rep-select" value={reason} onChange={(e) => go({ reason: e.target.value })}><option value="">All reasons</option>{reasons.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></div>
      <div><label htmlFor="rf-hack">Hackathon</label><select id="rf-hack" className="rep-select" value={hackathon} onChange={(e) => go({ hackathon: e.target.value })}><option value="">All hackathons</option>{hackathons.map((h) => <option key={h.id} value={h.id}>{h.title}</option>)}</select></div>
      <div><Link className="one-btn one-btn-ghost" href="/hackathons/reports">Clear filters</Link></div>
    </form>
  );
}
