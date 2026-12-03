import { z } from "zod";
import { cleanText } from "@/lib/normalize";

export const MASTER_TYPES = ["institutions", "degrees", "departments", "statuses"] as const;
export type MasterType = (typeof MASTER_TYPES)[number];

export const MASTER_LABELS: Record<MasterType, { plural: string; singular: string }> = {
  institutions: { plural: "Institutions", singular: "Institution" },
  degrees: { plural: "Degrees", singular: "Degree" },
  departments: { plural: "Departments", singular: "Department" },
  statuses: { plural: "Student Statuses", singular: "Status" },
};

/** Status colours are token keys, never raw hex (CLAUDE.md §7). */
export const STATUS_COLOR_TOKENS = ["accent", "primary", "deep", "muted"] as const;

const name = z.preprocess((v) => cleanText(v), z.string().min(1, "Name is required").max(120));
const optText = (max: number) => z.preprocess((v) => (cleanText(v) === "" ? undefined : cleanText(v)), z.string().max(max).optional());
const bool = z.preprocess((v) => {
  if (typeof v === "boolean") return v;
  const s = cleanText(v).toLowerCase();
  if (s === "") return undefined;
  return ["true", "yes", "y", "1"].includes(s) ? true : ["false", "no", "n", "0"].includes(s) ? false : v;
}, z.boolean({ error: "Use yes/no" }).optional());

export const masterSchemas = {
  institutions: z.object({ name, shortCode: optText(20), city: optText(80), state: optText(80), isPartner: bool }).strict(),
  degrees: z
    .object({
      name,
      level: z.preprocess((v) => cleanText(v).toUpperCase(), z.enum(["UG", "PG", "DIPLOMA"], { error: "Level must be UG, PG or Diploma" })),
    })
    .strict(),
  departments: z
    .object({
      name,
      shortCode: optText(20),
      aliases: z.preprocess(
        (v) => (Array.isArray(v) ? v : cleanText(v) === "" ? [] : String(v).split(/[;|]/)).map((a: unknown) => cleanText(a)).filter(Boolean),
        z.array(z.string().max(80)).max(30),
      ),
    })
    .strict(),
  statuses: z
    .object({
      name,
      color: z.preprocess((v) => (cleanText(v) === "" ? undefined : cleanText(v)), z.enum(STATUS_COLOR_TOKENS).optional()),
      isActiveState: bool,
    })
    .strict(),
} as const;

export type MasterInput<T extends MasterType> = z.output<(typeof masterSchemas)[T]>;
