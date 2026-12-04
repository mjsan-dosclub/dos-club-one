"use client";
import Link from "next/link";
import type { ReactNode } from "react";
import { useActionState } from "react";
import { TRAVEL } from "@/lib/validation/zing";
import { GROUPS, type InterestRow } from "@/server/zing-lists";
import { saveZingAction, type FormState } from "../actions";

type Z = { skills: string; tech: string; rolesHave: string; rolesLearn: string; contribution: string; city: string; travel: string; linkedin: string; github: string; discord: string; useAnswers: boolean; showCard: boolean };
const EMPTY: Z = { skills: "", tech: "", rolesHave: "", rolesLearn: "", contribution: "", city: "", travel: "", linkedin: "", github: "", discord: "", useAnswers: false, showCard: false };

export function ZingForm({ interests, picked, z }: { interests: InterestRow[]; picked: string[]; z: Z | null }) {
  const [s, run, pending] = useActionState<FormState, FormData>(saveZingAction, {});
  const v = z ?? EMPTY;
  const f = (id: string, name: keyof Z, label: string, ph: string, hint?: string, required = false) => (
    <div className="one-field"><label htmlFor={id}>{label}{required && <span className="zing-star" aria-hidden="true"> *</span>}</label><input id={id} name={name} defaultValue={String(v[name])} className="one-input zing-input" placeholder={ph} />{hint && <p className="one-help">{hint}</p>}</div>
  );
  const sec = (title: string, sub: string, body: ReactNode, id?: string) => (
    <section className="one-card zing-card-24 zing-pf-card" aria-labelledby={id}><div className="zing-pf-t" id={id}>{title}</div><p className="zing-pf-sub">{sub}</p><div className="zing-pf-body">{body}</div></section>
  );
  const consent = (name: string, checked: boolean, t: string, d: string) => (
    <label className="zing-consent"><input type="checkbox" name={name} defaultChecked={checked} /><span className="zing-consent-box" aria-hidden="true" /><span><span className="zing-consent-t">{t}</span><span className="zing-consent-d">{d}</span></span></label>
  );
  return (
    <form action={run} className="zing-pf" aria-labelledby="zp-h">
      <div className="zing-pf-main">
        <section className="one-card zing-card-24 zing-pf-card" aria-labelledby="zp-h"><div className="zing-pf-t" id="zp-h">What lights you up?</div><p className="zing-pf-sub">Pick what you would happily spend a weekend on. This is what finds your hackathons.</p>
          <div className="zing-pf-body">
            {GROUPS.map(([g, label], k) => (
              <fieldset key={g} className="zing-set"><legend className="one-eyebrow">{g === "LEVEL" ? "How you like to take part" : label}</legend>
                <div className="zing-pf-chips">{interests.filter((i) => i.group === g).map((i) => <label key={i.id} className="zing-pick-chip"><input type="checkbox" name="interestIds" value={i.id} defaultChecked={picked.includes(i.id)} /><span>{i.name}</span></label>)}</div>
              </fieldset>
            ))}
          </div>
        </section>
        {sec("Skills and roles", "Be specific. It helps us suggest people who fill the gaps in your team.", <>
          <div className="zing-pf-grid2">
            {f("zp-skills", "skills", "Skills you have", "React, research, prototyping")}
            {f("zp-tech", "tech", "Tech you are comfortable with", "TypeScript, Python, Figma")}
            {f("zp-have", "rolesHave", "Roles you want to play", "Backend, UI/UX, presenter")}
            {f("zp-learn", "rolesLearn", "Roles you want to learn", "User research")}
          </div>
          <div className="one-field zing-pf-mt"><label htmlFor="zp-contrib">What you can contribute</label><textarea id="zp-contrib" name="contribution" defaultValue={v.contribution} className="one-input zing-input" rows={3} maxLength={800} /><p className="one-help">Shown on your match card. 8 to 800 characters.</p></div>
        </>)}
        {sec("Travel", "Tell us how far you can go.", (
          <div className="zing-pf-grid12">
            {f("zp-city", "city", "Your city", "Chennai")}
            <div><div className="zing-pf-lab">Travel flexibility</div><div className="zing-pf-chips">{Object.entries(TRAVEL).map(([k, l]) => <label key={k} className="zing-pick-chip"><input type="radio" name="travel" value={k} defaultChecked={v.travel === k} /><span>{l}</span></label>)}</div></div>
          </div>
        ))}
        {sec("Online profiles", "All three are required to turn on matching. If you do not have one yet, create it first.", (
          <div className="zing-pf-grid3">
            {f("zp-li", "linkedin", "LinkedIn profile", "https://linkedin.com/in/...", "Shown to a member only after you accept their request.", true)}
            {f("zp-gh", "github", "GitHub profile", "https://github.com/...", "Shown to a member only after you accept their request.", true)}
            {f("zp-dc", "discord", "Discord username", "yourname", "Shown to a member only after you accept their request.", true)}
          </div>
        ))}
        <section className="one-card zing-card-24 zing-pf-card"><div className="zing-pf-t">Your hackathon history</div><p className="zing-pf-sub">We read this from Skills, My profile, Accomplishments. Add every hackathon you took part in there so matches can see what you have done.</p><div className="zing-pf-body"><Link className="one-btn one-btn-ghost" href="/student/profile">Open accomplishments</Link></div></section>
        {sec("Privacy and consent", "Both are off until you turn them on. You can change them at any time.", <>
          {consent("useAnswers", v.useAnswers, "Use my answers to suggest hackathons and teammates", "The AI sees your interests and skills, never your name, email or phone.")}
          {consent("showCard", v.showCard, "Let other members see my match card", "Only people we suggest to you can see it, and only the masked fields on the right.")}
          {s.error && <div role="alert" className="one-error">{s.error}</div>}
          {s.saved && <div role="status" className="flash"><span className="flash-icon" aria-hidden="true">✓</span><span>Profile saved. Your picks refresh within a minute.</span></div>}
          <div className="zing-pf-actions"><button className="one-btn" type="submit" disabled={pending}>{pending ? "Saving…" : "Save profile"}</button></div>
        </>)}
      </div>
      <aside className="zing-pf-aside">
        <section className="one-card">
          <div className="one-eyebrow">What others see before you accept</div>
          <div className="zing-pf-hidden"><div className="zing-pf-hav" aria-hidden="true"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></svg></div><div><div className="zing-pf-hn">Hidden member</div><div className="zing-pf-hs">Name and college are hidden</div></div></div>
          <div className="zing-pf-gap12" />
          <div className="one-eyebrow">Hidden until you accept a request</div>
          <div className="zing-pf-gap6" />
          <div className="zing-pf-x"><span>✕</span><span>Your name and college</span></div>
          <div className="zing-pf-x"><span>✕</span><span>Your LinkedIn, GitHub and Discord (shown only after you accept)</span></div>
          <div className="one-eyebrow">Never shown, even after accepting</div>
          <div className="zing-pf-gap6" />
          <div className="zing-pf-x"><span>✕</span><span>Phone number or email</span></div>
          <div className="zing-pf-x"><span>✕</span><span>Photo, gender, age or marks</span></div>
        </section>
        <div className="zing-pf-gap16" />
        <div className="one-notice"><span className="one-notice-icon" aria-hidden="true">i</span><div className="zing-pf-info"><b>You are always in control</b><span>Turn off the match card and you disappear from all suggestions at once.</span></div></div>
      </aside>
    </form>
  );
}
