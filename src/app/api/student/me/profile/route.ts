import { getProfile } from "@/server/profile";
import { withStudent } from "@/server/student/session";
import { json } from "@/server/http";

export const GET = withStudent(async (ctx) => json({ profile: await getProfile(ctx.student.studentId) }));
