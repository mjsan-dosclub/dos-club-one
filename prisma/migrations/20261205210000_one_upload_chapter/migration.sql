-- DC-141: a student upload goes into one chosen chapter.
ALTER TABLE "public"."upload_jobs" ADD COLUMN "chapterId" TEXT;
