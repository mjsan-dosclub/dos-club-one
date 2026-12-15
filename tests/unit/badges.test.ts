import { describe, it, expect } from "vitest";
import { BADGES, evaluateDerived, type BadgeInput, type SkillsSignals } from "@/lib/badges";
import { onboardingDone, xpFromQualified } from "@/lib/friday-progress";

const opp = (n: number, kind: "q" | "p" | "m" | "u", domain: string | null = null): BadgeInput => ({
  episodeId: n, date: `2026-${String(Math.floor((n - 1) / 4) + 6).padStart(2, "0")}-${String(((n - 1) % 4) * 7 + 1).padStart(2, "0")}`, held: kind !== "u",
  seconds: kind === "q" ? 3600 : kind === "p" ? 1800 : 0, scheduledSeconds: 3600, attended: kind === "q" || kind === "p", qualified: kind === "q", domain,
});
const run = (n: number, from = 1, domain: string | null = null) => Array.from({ length: n }, (_, i) => opp(from + i, "q", domain));
const get = (list: BadgeInput[], key: string) => evaluateDerived(list).find((b) => b.key === key)!;

describe("badges (DC-254, DC-256, DC-257)", () => {
  it("BDG-01 the 18 badges: 9 learning, 5 capability, 4 community, each with a unique key and a name", () => {
    expect(BADGES).toHaveLength(18);
    expect(new Set(BADGES.map((b) => b.key)).size).toBe(18);
    expect(BADGES.filter((b) => b.group === "learning").map((b) => b.name)).toEqual(["Welcome", "First Step", "Emerging Learner", "Consistent Learner", "Committed Learner", "Distinguished Learner", "52 Fridays Champion", "7-Friday Streak", "Curious Mind"]);
    expect(BADGES.filter((b) => b.group === "capability").map((b) => b.name)).toEqual(["Problem Solver", "Builder", "Open Source Contributor", "Hackathon Participant", "Hackathon Winner"]);
    expect(BADGES.filter((b) => b.group === "community").map((b) => b.name)).toEqual(["Team Builder", "Peer Mentor", "Chapter Ambassador", "Lead Ambassador"]);
  });

  it("BDG-02 the Friday tiers are earned at 10, 20, 30, 40 and 52 qualified sessions, not before", () => {
    expect(get(run(9), "emerging-learner")).toMatchObject({ earned: false, have: 9, need: 10 });
    expect(get(run(10), "emerging-learner")).toMatchObject({ earned: true, have: 10, need: 10 });
    expect(get(run(19), "consistent-learner").earned).toBe(false);
    expect(get(run(20), "consistent-learner").earned).toBe(true);
    expect(get(run(30), "committed-learner").earned).toBe(true);
    expect(get(run(39), "distinguished-learner").earned).toBe(false);
    expect(get(run(40), "distinguished-learner").earned).toBe(true);
    expect(get(run(51), "fridays-champion").earned).toBe(false);
    expect(get(run(52), "fridays-champion")).toMatchObject({ earned: true, have: 52 });
  });

  it("BDG-03 only qualified sessions count: attended, missed and upcoming ones do not", () => {
    const list = [...run(9), opp(10, "p"), opp(11, "m"), opp(12, "u")];
    expect(get(list, "emerging-learner")).toMatchObject({ earned: false, have: 9 });
  });

  it("BDG-04 the 7-Friday Streak needs 7 qualified Fridays in a row; a held miss restarts the count", () => {
    expect(get(run(6), "friday-streak-7")).toMatchObject({ earned: false, have: 6, need: 7 });
    expect(get(run(7), "friday-streak-7").earned).toBe(true);
    const broken = [...run(6), opp(7, "m"), ...run(6, 8)];
    expect(get(broken, "friday-streak-7")).toMatchObject({ earned: false, have: 6 });
    const unbroken = [...run(4), opp(5, "u"), ...run(3, 6)]; // an upcoming Friday never breaks it
    expect(get(unbroken, "friday-streak-7").earned).toBe(true);
  });

  it("BDG-05 Curious Mind needs qualified sessions in 3 different domains; blank domains and repeats do not count", () => {
    const list = [opp(1, "q", "Web"), opp(2, "q", "web "), opp(3, "q", "Data"), opp(4, "q", null), opp(5, "p", "AI")];
    expect(get(list, "curious-mind")).toMatchObject({ earned: false, have: 2, need: 3 });
    expect(get([...list, opp(6, "q", "Security")], "curious-mind")).toMatchObject({ earned: true, have: 3 });
  });

  it("BDG-06 badges with no rule that can be checked yet are not evaluated, so nobody can earn them by accident", () => {
    const keys = evaluateDerived(run(52)).map((b) => b.key);
    for (const k of ["problem-solver", "builder", "open-source-contributor", "team-builder", "peer-mentor", "chapter-ambassador", "lead-ambassador", "hackathon-winner", "hackathon-participant"]) expect(keys).not.toContain(k);
    expect(BADGES.filter((b) => b.source === "manual").map((b) => b.key)).toEqual(["hackathon-participant", "hackathon-winner", "chapter-ambassador", "lead-ambassador"]);
  });

  it("BDG-07 First Step needs a target role AND 5 rated skills; either alone is not enough", () => {
    const f = (sk: SkillsSignals) => evaluateDerived([], sk).find((b) => b.key === "first-step")!;
    expect(f({ hasTargetRole: true, skillsRated: 4, hackathonEntries: 0 })).toMatchObject({ earned: false, have: 4, need: 5 });
    expect(f({ hasTargetRole: false, skillsRated: 9, hackathonEntries: 0 })).toMatchObject({ earned: false, have: 5, hint: "Choose a target role" });
    expect(f({ hasTargetRole: true, skillsRated: 5, hackathonEntries: 0 }).earned).toBe(true);
    expect(onboardingDone(true, 5)).toBe(true);
    expect(onboardingDone(false, 50)).toBe(false);
  });

  it("BDG-08 Hackathon Participant is never earned by typing an entry: a Super Admin confirms it; onboarding adds 50 XP once", () => {
    const keys = evaluateDerived([], { hasTargetRole: true, skillsRated: 9, hackathonEntries: 7 }).map((b) => b.key);
    expect(keys).not.toContain("hackathon-participant");
    expect(xpFromQualified(16)).toBe(800);
    expect(xpFromQualified(16, true)).toBe(850);
  });

  it("BDG-09 Welcome is earned by signing in to One and by nothing else", () => {
    const w = (signedUp: boolean) => evaluateDerived([], { hasTargetRole: false, skillsRated: 0, hackathonEntries: 0, signedUp }).find((b) => b.key === "welcome")!;
    expect(w(false)).toMatchObject({ earned: false, have: 0, need: 1 });
    expect(w(true)).toMatchObject({ earned: true, have: 1 });
    expect(BADGES[0]).toMatchObject({ key: "welcome", group: "learning", source: "derived" });
  });
});
