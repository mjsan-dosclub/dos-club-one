-- DC-140 step A (expand): students map to a chapter. Both columns stay optional until the backfill and contract steps.
ALTER TABLE "public"."students" ALTER COLUMN "institutionId" DROP NOT NULL;
ALTER TABLE "public"."students" ADD COLUMN "chapterId" TEXT;
CREATE INDEX "students_chapterId_idx" ON "public"."students"("chapterId");
ALTER TABLE "public"."students" ADD CONSTRAINT "students_chapterId_fkey" FOREIGN KEY ("chapterId") REFERENCES "one"."chapters"("id") ON DELETE SET NULL ON UPDATE CASCADE;
