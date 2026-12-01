-- CreateEnum
CREATE TYPE "one"."ChapterKind" AS ENUM ('COLLEGE', 'COMMON');

-- AlterEnum
ALTER TYPE "Role" ADD VALUE 'COLLEGE_ADMIN';

-- AlterTable
ALTER TABLE "one"."members" ADD COLUMN     "chapterId" TEXT;

-- CreateTable
CREATE TABLE "one"."chapters" (
    "id" TEXT NOT NULL,
    "kind" "one"."ChapterKind" NOT NULL DEFAULT 'COLLEGE',
    "name" TEXT NOT NULL,
    "website" TEXT,
    "seats" INTEGER,
    "startsOn" DATE NOT NULL,
    "endsOn" DATE NOT NULL,
    "paymentRef" TEXT,
    "adminName" TEXT,
    "adminEmail" TEXT,
    "extraEmail" TEXT,
    "createdBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "chapters_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "one"."chapter_admins" (
    "id" TEXT NOT NULL,
    "adminUserId" TEXT NOT NULL,
    "chapterId" TEXT NOT NULL,

    CONSTRAINT "chapter_admins_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "chapter_admins_adminUserId_key" ON "one"."chapter_admins"("adminUserId");

-- CreateIndex
CREATE INDEX "chapter_admins_chapterId_idx" ON "one"."chapter_admins"("chapterId");

-- CreateIndex
CREATE INDEX "members_chapterId_idx" ON "one"."members"("chapterId");

-- AddForeignKey
ALTER TABLE "one"."members" ADD CONSTRAINT "members_chapterId_fkey" FOREIGN KEY ("chapterId") REFERENCES "one"."chapters"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "one"."chapter_admins" ADD CONSTRAINT "chapter_admins_adminUserId_fkey" FOREIGN KEY ("adminUserId") REFERENCES "admin_users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "one"."chapter_admins" ADD CONSTRAINT "chapter_admins_chapterId_fkey" FOREIGN KEY ("chapterId") REFERENCES "one"."chapters"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- The one common DOS Club chapter (canvas 39): always on, no seat limit. Its dates are not used.
INSERT INTO "one"."chapters" ("id", "kind", "name", "startsOn", "endsOn") VALUES ('common', 'COMMON', 'DOS Club common chapter', '2026-01-01', '2026-01-01') ON CONFLICT ("id") DO NOTHING;

-- Same lockdown as the other `one` tables: Row Level Security on, no policies; the Data API roles get nothing.
DO $$
DECLARE t record;
BEGIN
  FOR t IN SELECT tablename FROM pg_tables WHERE schemaname = 'one' LOOP
    EXECUTE format('ALTER TABLE one.%I ENABLE ROW LEVEL SECURITY', t.tablename);
  END LOOP;
END $$;
