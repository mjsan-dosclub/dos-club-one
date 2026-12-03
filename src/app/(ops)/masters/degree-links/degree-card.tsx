"use client";
import { useActionState } from "react";
import { saveDegreeLinksAction, type LinkState } from "./actions";
import type { DegreeLinkRow, DepartmentChoice } from "@/server/degree-links";

/** One degree: tick the departments it offers. Nothing ticked = every department. */
export function DegreeCard({ degree, departments }: { degree: DegreeLinkRow; departments: DepartmentChoice[] }) {
  const [state, run, pending] = useActionState<LinkState, FormData>(saveDegreeLinksAction, {});
  const on = new Set(degree.departmentIds);
  return (
    <form action={run} className="one-card" aria-labelledby={`dg-${degree.id}`}>
      <input type="hidden" name="degreeId" value={degree.id} />
      <h3 id={`dg-${degree.id}`} style={{ marginTop: 0 }}>{degree.name} {!degree.isActive && <span className="one-badge one-badge-muted">Inactive</span>}</h3>
      <p className="one-help">{on.size === 0 ? "No departments chosen: this degree offers every department." : `${on.size} ${on.size === 1 ? "department" : "departments"} offered.`}</p>
      <fieldset style={{ border: 0, padding: 0, margin: 0 }}>
        <legend className="sr-only">Departments offered by {degree.name}</legend>
        <div className="dl-grid">
          {departments.map((d) => (
            <label key={d.id} className="one-check"><input type="checkbox" name="departmentIds" value={d.id} defaultChecked={on.has(d.id)} /> {d.name}{!d.isActive ? " (inactive)" : ""}</label>
          ))}
        </div>
      </fieldset>
      {state.error && <div role="alert" className="one-error">{state.error}</div>}
      {state.ok && <div role="status" className="flash"><span className="flash-icon" aria-hidden="true">✓</span><span>{state.ok}</span></div>}
      <div className="one-actions"><button className="one-btn" type="submit" disabled={pending}>{pending ? "Saving…" : "Save"}</button></div>
    </form>
  );
}
