-- DC-140 step E (contract): every student belongs to a chapter; institutions are gone. Owner approved the DROP statements in chat (5 Dec 2026).
-- Fails (and changes nothing) if any student still has no chapter: run scripts/backfill-student-chapter.ts first.
ALTER TABLE "public"."students" DROP CONSTRAINT "students_chapterId_fkey";
ALTER TABLE "public"."students" ALTER COLUMN "chapterId" SET NOT NULL;
ALTER TABLE "public"."students" ADD CONSTRAINT "students_chapterId_fkey" FOREIGN KEY ("chapterId") REFERENCES "one"."chapters"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "public"."students" DROP CONSTRAINT "students_institutionId_fkey";
DROP INDEX "public"."students_institutionId_idx";
ALTER TABLE "public"."students" DROP COLUMN "institutionId";
DROP TABLE "public"."institutions";
