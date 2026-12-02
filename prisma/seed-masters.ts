// Degrees, departments and which department belongs to which degree (DC-075). Reference data, not people: safe for any environment.
// Drafted for the owner to review; admins can add or change rows in Masters afterwards. Re-running changes nothing that already exists.
import { nameKey } from "../src/lib/normalize";
import type { scriptClient } from "./client-for-scripts";

type Level = "UG" | "PG";
export const ENGINEERING_DEPARTMENTS = [
  "Computer Science and Engineering", "Information Technology", "Artificial Intelligence and Data Science", "Artificial Intelligence and Machine Learning",
  "Cyber Security", "Electronics and Communication Engineering", "Electrical and Electronics Engineering", "Mechanical Engineering", "Civil Engineering",
  "Mechatronics Engineering", "Automobile Engineering", "Aeronautical Engineering", "Biomedical Engineering", "Biotechnology", "Chemical Engineering",
] as const;
const ARTS_SCIENCE = {
  computing: ["Computer Science", "Information Technology", "Data Science", "Computer Applications"],
  science: ["Mathematics", "Physics", "Chemistry", "Statistics", "Electronics", "Biotechnology", "Microbiology", "Visual Communication"],
  arts: ["English", "Economics", "Tamil", "History", "Psychology"],
} as const;

/** degree name, level, departments it offers */
export const DEGREE_LINKS: { name: string; level: Level; departments: readonly string[] }[] = [
  { name: "B.E.", level: "UG", departments: ENGINEERING_DEPARTMENTS },
  { name: "B.Tech", level: "UG", departments: ENGINEERING_DEPARTMENTS },
  { name: "M.E.", level: "PG", departments: ENGINEERING_DEPARTMENTS },
  { name: "M.Tech", level: "PG", departments: ENGINEERING_DEPARTMENTS },
  { name: "B.Sc", level: "UG", departments: [...ARTS_SCIENCE.computing.filter((d) => d !== "Computer Applications"), ...ARTS_SCIENCE.science] },
  { name: "BCA", level: "UG", departments: ["Computer Applications"] },
  { name: "B.Com", level: "UG", departments: ["Commerce", "Accounting and Finance"] },
  { name: "BBA", level: "UG", departments: ["Business Administration"] },
  { name: "B.A.", level: "UG", departments: ARTS_SCIENCE.arts },
  { name: "M.Sc", level: "PG", departments: [...ARTS_SCIENCE.computing.filter((d) => d !== "Computer Applications"), ...ARTS_SCIENCE.science] },
  { name: "MCA", level: "PG", departments: ["Computer Applications"] },
  { name: "M.Com", level: "PG", departments: ["Commerce", "Accounting and Finance"] },
  { name: "MBA", level: "PG", departments: ["Business Administration"] },
  { name: "M.A.", level: "PG", departments: ARTS_SCIENCE.arts },
];

type Db = ReturnType<typeof scriptClient>;

export async function seedDegreesAndDepartments(db: Db) {
  const departments = new Set(DEGREE_LINKS.flatMap((d) => d.departments));
  for (const name of departments) await db.department.upsert({ where: { nameKey: nameKey(name) }, create: { name, nameKey: nameKey(name) }, update: {} });
  for (const d of DEGREE_LINKS) {
    const degree = await db.degree.upsert({ where: { nameKey: nameKey(d.name) }, create: { name: d.name, nameKey: nameKey(d.name), level: d.level }, update: {} });
    for (const dep of d.departments) {
      const department = await db.department.findUniqueOrThrow({ where: { nameKey: nameKey(dep) } });
      await db.degreeDepartment.upsert({ where: { degreeId_departmentId: { degreeId: degree.id, departmentId: department.id } }, create: { degreeId: degree.id, departmentId: department.id }, update: {} });
    }
  }
}
