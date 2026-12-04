"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import Link from "next/link";
import { DialogCard } from "@/components/admin/dialog-card";
import { RolePicker } from "@/components/skills/role-picker";
import { SkillPicker } from "@/components/skills/skill-picker";
import type { RoleOption } from "@/lib/role-search";
import { LevelBar, Meter } from "@/components/skills/level-bar";
import type { Profile } from "@/server/profile";
import { useSave } from "../profile/profile-editor";
import type { Catalog } from "../profile/list-section";

type Level = { n: number; name: string };
type NextSession = { id: number; episode: number | null; title: string | null };

// Career plan (board 46): target role, skill gaps with Update, the role roadmap and recommended sessions; the other framework skills stay below.
export function CareerPlan({ profile, roles, catalog, levels, sessions }: { profile: Profile; roles: RoleOption[]; catalog: Catalog; levels: Level[]; sessions: NextSession[] }) {
  const router = useRouter();
  const refresh = () => router.refresh();
  const g = profile.gap;
  const pct = Math.round(g.share * 100);
  const gaps = g.rows.filter((r) => r.gap > 0);
  const lvl = (n: number) => levels.find((l) => l.n === n)?.name ?? `L${n}`;
  const t = profile.targetRole;
  const avg = g.rows.length ? Math.round(g.rows.reduce((n, r) => n + r.current, 0) / g.rows.length) : 0;
  return (
    <>
      <div className="m-cols cp-cols">
        <div className="cp-col">
          <section className="one-card cp-card" aria-labelledby="cp-role-h">
            <span className="one-eyebrow" id="cp-role-h">Target role</span>
            <TargetRole profile={profile} roles={roles} onSaved={refresh} />
            {t && (
              <>
                <div className="cp-meter" data-testid="cp-summary"><Meter value={pct} label="Required skills met" /></div>
                <div className="one-sub cp-meter-sub">{pct}% ready. {gaps.length} {gaps.length === 1 ? "skill" : "skills"} to close.</div>
              </>
            )}
          </section>
          <section className="one-card cp-card" aria-labelledby="cp-gap-h">
            <h2 id="cp-gap-h" className="m-sec-t">Skill gaps</h2>
            {!t && <p className="one-sub cp-empty">Choose a target role to see which skills to close.</p>}
            {t && gaps.length === 0 && <p className="one-sub cp-empty">No gaps. You meet every required skill.</p>}
            {gaps.map((r) => <GapRow key={r.code} row={r} lvl={lvl} levels={levels} onSaved={refresh} />)}
          </section>
        </div>
        <div className="cp-col">
          {t && t.roadmap.length > 0 && (
            <section className="one-card" aria-labelledby="cp-road-h">
              <h2 id="cp-road-h" className="m-sec-t">Roadmap</h2>
              <ol className="cp-steps" data-testid="cp-roadmap">
                {t.roadmap.map((r, i) => (
                  <li key={i}><span className={`cp-dot${r.levelNum <= avg ? " cp-dot-on" : ""}`}>{i + 1}</span><span>{r.whatYouDo}</span></li>
                ))}
              </ol>
            </section>
          )}
          <section className="one-card">
            <span className="one-eyebrow">Recommended sessions</span>
            {sessions.length === 0 ? <div className="cp-sessions one-muted">No upcoming sessions yet.</div> : (
              <div className="cp-sessions">{sessions.map((s) => <div key={s.id}><Link href={`/sessions/${s.id}`}>EP {s.episode ?? "–"} · {s.title ?? "Untitled"}</Link></div>)}</div>
            )}
          </section>
        </div>
      </div>
      <section className="one-card cp-other">
        <OtherSkills profile={profile} catalog={catalog} onSaved={refresh} />
      </section>
    </>
  );
}

function GapRow({ row, lvl, levels, onSaved }: { row: Profile["gap"]["rows"][number]; lvl: (n: number) => string; levels: Level[]; onSaved: () => void }) {
  const save = useSave();
  const [open, setOpen] = useState(false);
  const [level, setLevel] = useState(row.current);
  return (
    <div className="cp-gap">
      <div className="cp-gap-name">{row.name}<div className="cp-gap-sub">Needed: {lvl(row.required)} · You: {row.current > 0 ? lvl(row.current) : "None"}</div></div>
      <button type="button" className="one-btn one-btn-ghost" onClick={() => setOpen(true)}>Update</button>
      <DialogCard open={open} onOpenChange={setOpen} title={`Update ${row.name}`} sub={`The role needs ${lvl(row.required)}. Choose the level you have today.`}>
        <div className="ap-field"><label htmlFor={`lv-${row.code}`}>Your level</label>
          <select id={`lv-${row.code}`} className="cf-input" value={level} onChange={(e) => setLevel(Number(e.target.value))}>
            {[0, 1, 2, 3, 4, 5, 6].map((n) => <option key={n} value={n}>{n === 0 ? "None yet" : lvl(n)}</option>)}
          </select></div>
        <div className="dc-btns cp-dlg-btns">
          <button type="button" className="one-btn" onClick={async () => { if ((await save("/api/student/me/skills", { ratings: [{ code: row.code, level }] }, "Skill saved")).ok) { setOpen(false); onSaved(); } }}>Save level</button>
          <button type="button" className="one-btn one-btn-ghost" onClick={() => setOpen(false)}>Cancel</button>
        </div>
      </DialogCard>
    </div>
  );
}

function TargetRole({ profile, roles, onSaved }: { profile: Profile; roles: RoleOption[]; onSaved: () => void }) {
  const save = useSave();
  const [roleId, setRoleId] = useState(profile.targetRole?.id ?? "");
  const [open, setOpen] = useState(false);
  const t = profile.targetRole;
  // A retired target role isn't in the active list; keep it so its chip shows a name.
  const options = t && !roles.some((r) => r.id === t.id) ? [...roles, { id: t.id, name: t.name, category: t.category, levelMin: t.levelMin, levelMax: t.levelMax }] : roles;
  return (
    <>
      <button type="button" className="cp-role-box" aria-expanded={open} onClick={() => setOpen(!open)}>
        <span>{t ? t.name : "No target role yet"}</span><span className="cp-change">{t ? "Change" : "Choose"} &#9662;</span>
      </button>
      {open && (
        <div className="cp-picker">
          <RolePicker id="role" label="Target role (the job you're aiming for)" single roles={options} selected={roleId ? [roleId] : []} onChange={(ids) => setRoleId(ids[0] ?? "")} hint="Search with job words, e.g. developer, tester, data, cloud. Pick one." />
          <div>
            <button type="button" className="one-btn" disabled={roleId === (t?.id ?? "")} onClick={async () => { if ((await save("/api/student/me/target-role", { roleId: roleId || null }, "Target role saved")).ok) { setOpen(false); onSaved(); } }}>Save role</button>
          </div>
        </div>
      )}
    </>
  );
}

function OtherSkills({ profile, catalog, onSaved }: { profile: Profile; catalog: Catalog; onSaved: () => void }) {
  const save = useSave();
  const [code, setCode] = useState("");
  const [level, setLevel] = useState(1);
  const required = new Set(profile.gap.rows.map((r) => r.code));
  return (
    <div style={{ display: "grid", gap: "0.6rem" }}>
      <h3 style={{ fontSize: "1rem", fontWeight: 600 }}>Other framework skills</h3>
      {profile.otherSkills.length > 0 && (
        <ul style={{ listStyle: "none", padding: 0, display: "grid", gap: "0.4rem" }}>
          {profile.otherSkills.map((s) => (
            <li key={s.code} style={{ display: "flex", gap: "0.6rem", alignItems: "center", flexWrap: "wrap" }}>
              <span style={{ fontWeight: 600 }}>{s.name}</span>
              <span style={{ marginLeft: "auto" }}><LevelBar current={s.verified ?? s.self} label={s.verified != null ? `L${s.verified} ✓` : `L${s.self}`} /></span>
            </li>
          ))}
        </ul>
      )}
      <SkillPicker id="os-skill" label="Skill" single catalog={catalog.filter((c) => !required.has(c.code))} selected={code ? [code] : []} onChange={(c) => setCode(c[0] ?? "")} hint="Search with everyday words, then set your level below." />
      <div style={{ display: "flex", gap: "0.6rem", flexWrap: "wrap", alignItems: "end" }}>
        <div className="field" style={{ flex: "0 1 10rem" }}>
          <label className="label" htmlFor="os-level">Your level</label>
          <select id="os-level" className="select" value={level} onChange={(e) => setLevel(Number(e.target.value))}>
            {[0, 1, 2, 3, 4, 5, 6].map((l) => (<option key={l} value={l}>L{l}</option>))}
          </select>
        </div>
        <button type="button" className="btn btn-secondary" disabled={!code} onClick={async () => { if ((await save("/api/student/me/skills", { ratings: [{ code, level }] }, "Skill saved")).ok) { setCode(""); onSaved(); } }}>
          Add / update
        </button>
      </div>
    </div>
  );
}
