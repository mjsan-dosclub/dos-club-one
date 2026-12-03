import { z } from "zod";

// Member knowledge library (canvas 63, 63b, DC-096). Types, uses and templates are the canvas lists.
export const LIBRARY_TYPES = {
  SKILLS: { label: "Skills and assessments", hint: "Skill levels, DISC and agile reports", template: "skills_assessments.csv", columns: ["email", "skill", "level", "source", "assessed_on"], use: "Rows per member and skill" },
  PROJECTS: { label: "Projects and portfolios", hint: "What students built, repos, demos", template: "projects.csv", columns: ["email", "title", "repo_url", "technologies", "summary"], use: "One row per project" },
  HACKATHON_RESULTS: { label: "Hackathon results", hint: "Teams, wins, lessons learned", template: "hackathon_results.csv", columns: ["email", "event", "team", "role", "result", "learning"], use: "One row per member and event" },
  MENTOR_NOTES: { label: "Mentor notes", hint: "Feedback and recommendations", template: "mentor_notes.csv", columns: ["member_email", "mentor", "note", "recommended_skills"], use: "One row per note" },
  INTERNSHIP_REPORTS: { label: "Internship reports", hint: "Weekly reports, outcomes", template: "internship_reports.csv", columns: ["email", "program", "week", "summary", "mentor_feedback"], use: "One row per weekly report" },
  SESSION_NOTES: { label: "Friday session notes", hint: "Slides, Q and A, resources", template: null, columns: [], use: "" },
  CAREER_PATHS: { label: "Career paths", hint: "Alumni journeys, role guides", template: null, columns: [], use: "" },
  CLUB_KNOWLEDGE: { label: "Club knowledge", hint: "FAQ, policies, how-tos", template: null, columns: [], use: "" },
} as const;
export type LibraryType = keyof typeof LIBRARY_TYPES;

/** What the library powers. Launch defaults are the owner's (SCOPE N09): four on, mentor matching and Ask the library off. */
export const LIBRARY_USES = [
  { key: "MATCH_FINDER", label: "Match finder", hint: "Suggest teammates by skills and interests", on: true },
  { key: "SKILL_SUGGESTIONS", label: "Skill suggestions", hint: "Map new projects and internships to skills", on: true },
  { key: "HACKATHON_RECOMMENDATIONS", label: "Hackathon recommendations", hint: "Pick events that fit each member", on: true },
  { key: "CAREER_ROADMAP", label: "Career roadmap", hint: "Draft next steps for a target role", on: true },
  { key: "MENTOR_MATCHING", label: "Mentor matching", hint: "Pair members with mentors", on: false },
  { key: "ASK_LIBRARY", label: "Ask the library", hint: "Admins ask questions across all files", on: false },
] as const;
export type LibraryUseKey = (typeof LIBRARY_USES)[number]["key"];

// Vercel caps a request body at 4.5 MB (DEP-1), so one file at a time and 4 MB each, not the 10 MB the canvas text says.
export const LIBRARY_MAX_BYTES = 4 * 1024 * 1024;
export const LIBRARY_EXTENSIONS = ["xlsx", "xls", "csv", "txt", "md", "json"] as const;

const blank = (v: unknown) => (typeof v === "string" && v.trim() === "" ? undefined : v);
export const libraryUploadSchema = z.object({
  type: z.enum(Object.keys(LIBRARY_TYPES) as [LibraryType, ...LibraryType[]], { error: "Choose what kind of file this is." }),
  label: z.preprocess(blank, z.string().trim().max(80, "Label can be 80 characters at most.").optional()),
  chapterId: z.preprocess(blank, z.string().uuid("Choose a chapter from the list.").optional()),
  consent: z.preprocess((v) => v === "on" || v === "true" || v === true, z.boolean()),
});
