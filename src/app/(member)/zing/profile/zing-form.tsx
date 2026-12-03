"use client";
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
    <div className="one-field"><label htmlFor={id}>{label}{required && <> <span aria-hidden="true">*</span></>}</label><input id={id} name={name} defaultValue={String(v[name])} className="one-input" placeholder={ph} />{hint && <p className="one-help">{hint}</p>}</div>
  );
  return (
    <form action={run} className="one-card" aria-labelledby="zp-h">
      <h2 id="zp-h" style={{ marginTop: 0 }}>What lights you up?</h2>
      <p className="one-help">Pick what you would happily spend a weekend on. This is what finds your hackathons.</p>
      {GROUPS.map(([g, label]) => (
        <fieldset key={g} className="zing-set"><legend>{g === "LEVEL" ? "How you like to take part" : label}</legend>
          {interests.filter((i) => i.group === g).map((i) => <label key={i.id} className="zing-pick"><input type="checkbox" name="interestIds" value={i.id} defaultChecked={picked.includes(i.id)} /> {i.name}</label>)}
        </fieldset>
      ))}
      <h2>Skills and roles</h2>
      {f("zp-skills", "skills", "Skills you have", "React, research, prototyping", "Separate with commas.")}
      {f("zp-tech", "tech", "Tech you are comfortable with", "TypeScript, Python, Figma")}
      {f("zp-have", "rolesHave", "Roles you want to play", "Backend, UI/UX, presenter")}
      {f("zp-learn", "rolesLearn", "Roles you want to learn", "User research")}
      <div className="one-field"><label htmlFor="zp-contrib">What you can contribute</label><textarea id="zp-contrib" name="contribution" defaultValue={v.contribution} className="one-input" rows={3} maxLength={800} /><p className="one-help">Shown on your match card. 8 to 800 characters.</p></div>
      <h2>Travel</h2>
      {f("zp-city", "city", "Your city", "Chennai")}
      <fieldset className="zing-set"><legend>Travel flexibility</legend>{Object.entries(TRAVEL).map(([k, l]) => <label key={k} className="zing-pick"><input type="radio" name="travel" value={k} defaultChecked={v.travel === k} /> {l}</label>)}</fieldset>
      <h2>Online profiles</h2>
      <p className="one-help">All three are required to turn on matching. Shown to a member only after you accept their request.</p>
      {f("zp-li", "linkedin", "LinkedIn profile", "https://linkedin.com/in/...", undefined, true)}
      {f("zp-gh", "github", "GitHub profile", "https://github.com/...", undefined, true)}
      {f("zp-dc", "discord", "Discord username", "yourname", undefined, true)}
      <h2>Privacy and consent</h2>
      <p className="one-help">Both are off until you turn them on. You can change them at any time.</p>
      <label className="zing-pick"><input type="checkbox" name="useAnswers" defaultChecked={v.useAnswers} /> Use my answers to suggest hackathons and teammates</label>
      <label className="zing-pick"><input type="checkbox" name="showCard" defaultChecked={v.showCard} /> Let other members see my match card</label>
      <p className="one-help">Others see only a hidden member, your roles, skills and what you have done. Never your name or college before you accept, never phone, email, photo, gender, age or marks. Turn the card off and you disappear from all suggestions at once.</p>
      {s.error && <div role="alert" className="one-error">{s.error}</div>}
      {s.saved && <div role="status" className="flash"><span className="flash-icon" aria-hidden="true">✓</span><span>Profile saved. Your picks refresh within a minute.</span></div>}
      <div className="one-actions"><button className="one-btn" type="submit" disabled={pending}>{pending ? "Saving…" : "Save profile"}</button></div>
    </form>
  );
}
