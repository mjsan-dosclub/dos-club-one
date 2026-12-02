import { chapterStudentsCsv } from "@/server/chapter-students";
import { SUPER, withAuth } from "@/server/http";

// The chapter's students as a CSV download, with the same filters as the screen.
export const GET = withAuth<{ id: string }>(SUPER, async (ctx, { id }) => {
  const csv = await chapterStudentsCsv(id, Object.fromEntries(new URL(ctx.req.url).searchParams), ctx.admin);
  return new Response(csv, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": 'attachment; filename="chapter-students.csv"', "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" } });
});
