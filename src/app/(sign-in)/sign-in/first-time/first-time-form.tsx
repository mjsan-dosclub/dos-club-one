"use client";
import { useActionState, useState } from "react";
import { submitProfileYears, submitRegistration, type RegisterState } from "../actions";

const Req = () => <span className="one-req" aria-hidden="true"> *</span>;

export function FirstTimeForm({ defaults, years, yearsOnly = false, lockedPassOutYear = null, lockedYearOfStudy = null, collegeLocked = false, degrees, departments, links }: { lockedPassOutYear?: number | null; lockedYearOfStudy?: string | null; collegeLocked?: boolean; defaults: { fullName: string; college: string; email: string; mobile?: string; courseStartYear?: number | null; passOutYear?: number | null; degreeId?: string; departmentId?: string }; years: readonly string[]; yearsOnly?: boolean; degrees: { id: string; name: string }[]; departments: { id: string; name: string }[]; links: Record<string, string[]> }) {
  const [state, action, pending] = useActionState<RegisterState, FormData>(yearsOnly ? submitProfileYears : submitRegistration, {});
  const e = state.errors ?? {};
  const v = state.values ?? {};
  const [degree, setDegree] = useState(String(v.degreeId ?? defaults.degreeId ?? ""));
  const offered = links[degree];
  const shown = offered ? departments.filter((d) => offered.includes(d.id)) : departments; // a degree with no list offers every department
  return (
    <form action={action} className="one-stack" style={{ gap: 16 }} noValidate>
      {e.form && <div role="alert" className="one-error">{e.form}</div>}
      {yearsOnly ? null : <>
      <div className="one-field">
        <label htmlFor="fullName">Full name as on your certificate<Req /></label>
        <input id="fullName" name="fullName" className="one-input" required autoComplete="name" defaultValue={String(v.fullName ?? defaults.fullName)} aria-invalid={!!e.fullName} aria-describedby="fullName-h" />
        <div id="fullName-h" className={e.fullName ? "one-error" : "one-help"}>{e.fullName ?? "You can confirm this once. Later changes go through Super Admin."}</div>
      </div>
      <div className="one-grid-2">
        <div className="one-field">
          <label htmlFor="mobile">Mobile number<Req /></label>
          <input id="mobile" name="mobile" className="one-input" required inputMode="numeric" autoComplete="tel-national" maxLength={10} placeholder="10-digit number" defaultValue={String(v.mobile ?? "")} aria-invalid={!!e.mobile} aria-describedby="mobile-h" />
          <div id="mobile-h" className={e.mobile ? "one-error" : "one-help"}>{e.mobile ?? "For session reminders."}</div>
        </div>
        <div className="one-field">
          <label htmlFor="yearOfStudy">Year of study<Req /></label>
          {lockedYearOfStudy ? (
            <>
              <input id="yearOfStudy" name="yearOfStudy" className="one-input" readOnly value={lockedYearOfStudy} aria-describedby="year-h" />
              <div id="year-h" className="one-help">Taken from your payment on OSF. You cannot change it here.</div>
            </>
          ) : (
            <select id="yearOfStudy" name="yearOfStudy" className="one-input" required defaultValue={String(v.yearOfStudy ?? "")} aria-invalid={!!e.yearOfStudy} aria-describedby="year-h">
              <option value="" disabled>Select year</option>
              {years.map((y) => <option key={y} value={y}>{y}</option>)}
            </select>
          )}
          {e.yearOfStudy && <div id="year-h" className="one-error">{e.yearOfStudy}</div>}
        </div>
      </div>
      <div className="one-field">
        <label htmlFor="college">College<Req /></label>
        <input id="college" name="college" className="one-input" required autoComplete="organization" readOnly={collegeLocked} defaultValue={String(v.college ?? defaults.college)} aria-invalid={!!e.college} aria-describedby="college-h" />
        <div id="college-h" className={e.college ? "one-error" : "one-help"}>{e.college ?? (collegeLocked ? "Pre-filled when your college invited you." : "Your college or organisation")}</div>
      </div>
      <div className="one-field">
        <label htmlFor="email">Email<Req /></label>
        <input id="email" className="one-input" readOnly value={defaults.email} aria-describedby="email-h" />
        <div id="email-h" className="one-help">From your sign-in account. Cannot be changed.</div>
      </div>
      </>}
      {yearsOnly ? <>
      <div className="one-field">
        <label htmlFor="mobile">Mobile number<Req /></label>
        <input id="mobile" name="mobile" className="one-input" required inputMode="numeric" autoComplete="tel-national" maxLength={10} placeholder="10-digit number" defaultValue={String(v.mobile ?? defaults.mobile ?? "")} aria-invalid={!!e.mobile} aria-describedby="mobile-h" />
        <div id="mobile-h" className={e.mobile ? "one-error" : "one-help"}>{e.mobile ?? "For session reminders."}</div>
      </div>
      <div className="one-field">
        <label htmlFor="college">College<Req /></label>
        <input id="college" name="college" className="one-input" required autoComplete="organization" readOnly={collegeLocked} defaultValue={String(v.college ?? defaults.college)} aria-invalid={!!e.college} aria-describedby="college-h" />
        <div id="college-h" className={e.college ? "one-error" : "one-help"}>{e.college ?? (collegeLocked ? "Pre-filled when your college invited you." : "Your college or organisation")}</div>
      </div>
      </> : null}
      <div className="one-grid-2">
        <div className="one-field">
          <label htmlFor="degreeId">Degree<Req /></label>
          <select id="degreeId" name="degreeId" className="one-input" required value={degree} onChange={(ev) => setDegree(ev.target.value)} aria-invalid={!!e.degreeId} aria-describedby="deg-h">
            <option value="" disabled>Select degree</option>
            {degrees.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
          </select>
          {e.degreeId && <div id="deg-h" className="one-error">{e.degreeId}</div>}
        </div>
        <div className="one-field">
          <label htmlFor="departmentId">Department<Req /></label>
          <select id="departmentId" name="departmentId" key={degree} className="one-input" required defaultValue={shown.some((d) => d.id === String(v.departmentId ?? defaults.departmentId ?? "")) ? String(v.departmentId ?? defaults.departmentId) : ""} aria-invalid={!!e.departmentId} aria-describedby="dep-h">
            <option value="" disabled>Select department</option>
            {shown.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
          </select>
          {e.departmentId && <div id="dep-h" className="one-error">{e.departmentId}</div>}
        </div>
      </div>
      <div className="one-grid-2">
        <div className="one-field">
          <label htmlFor="courseStartYear">Year you started your course<Req /></label>
          <input id="courseStartYear" name="courseStartYear" className="one-input" required inputMode="numeric" maxLength={4} placeholder="e.g. 2026" defaultValue={String(v.courseStartYear ?? defaults.courseStartYear ?? "")} aria-invalid={!!e.courseStartYear} aria-describedby="csy-h" />
          {e.courseStartYear && <div id="csy-h" className="one-error">{e.courseStartYear}</div>}
        </div>
        <div className="one-field">
          <label htmlFor="passOutYear">Passing-out year<Req /></label>
          <input id="passOutYear" name="passOutYear" className="one-input" required inputMode="numeric" maxLength={4} placeholder="e.g. 2030" readOnly={lockedPassOutYear !== null} defaultValue={lockedPassOutYear !== null ? String(lockedPassOutYear) : String(v.passOutYear ?? "")} aria-invalid={!!e.passOutYear} aria-describedby="poy-h" />
          {lockedPassOutYear !== null && <div className="one-help">You cannot change this after you register. It decides your price.</div>}
          {e.passOutYear && <div id="poy-h" className="one-error">{e.passOutYear}</div>}
        </div>
      </div>
      {yearsOnly ? null : <>
      <label className="one-check">
        <input type="checkbox" name="whatsappOptIn" defaultChecked={v.whatsappOptIn === true} />
        <span>Send me session reminders on WhatsApp. optional</span>
      </label>
      <div>
        <label className="one-check">
          <input type="checkbox" name="consent" required defaultChecked={v.consent === true} aria-invalid={!!e.consent} />
          <span>I am 18 or older and consent to Descience Open Source Club storing my details to run sessions and issue certificates.<Req /></span>
        </label>
        {e.consent && <div className="one-error" role="alert">{e.consent}</div>}
      </div>
      </>}
      <button className="one-btn one-btn-block" type="submit" disabled={pending}>{pending ? "Saving…" : "Save and continue"}</button>
      <div className="one-sub"><span className="one-req">*</span> required</div>
    </form>
  );
}
