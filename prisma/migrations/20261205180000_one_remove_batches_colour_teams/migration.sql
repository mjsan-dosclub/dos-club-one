-- DC-121: DOS Club batches and colour teams are not used in DOS Club One. Students no longer carry them.
ALTER TABLE "public"."students" DROP CONSTRAINT IF EXISTS "students_batchId_fkey";
ALTER TABLE "public"."students" DROP CONSTRAINT IF EXISTS "students_colourTeamId_fkey";
DROP INDEX IF EXISTS "public"."students_batchId_idx";
DROP INDEX IF EXISTS "public"."students_colourTeamId_idx";
ALTER TABLE "public"."students" DROP COLUMN "batchId";
ALTER TABLE "public"."students" DROP COLUMN "colourTeamId";
DROP TABLE "public"."batches";
DROP TABLE "public"."colour_teams";
