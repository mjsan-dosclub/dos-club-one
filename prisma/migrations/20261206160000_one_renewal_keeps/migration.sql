-- DC-202: a renewal that needs the college admin to choose students to keep (board 96). The owner runs prod:migrate.
CREATE TYPE "one"."ChapterRenewalStatus" AS ENUM ('PENDING', 'CONFIRMED');
ALTER TABLE "one"."chapter_renewals" ADD COLUMN "status" "one"."ChapterRenewalStatus" NOT NULL DEFAULT 'CONFIRMED';
ALTER TABLE "one"."chapter_renewals" ADD COLUMN "confirmedAt" TIMESTAMP(3);

CREATE TABLE "one"."chapter_renewal_keeps" (
    "id" TEXT NOT NULL,
    "renewalId" TEXT NOT NULL,
    "memberId" TEXT NOT NULL,
    CONSTRAINT "chapter_renewal_keeps_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "chapter_renewal_keeps_renewalId_memberId_key" ON "one"."chapter_renewal_keeps"("renewalId", "memberId");
ALTER TABLE "one"."chapter_renewal_keeps" ADD CONSTRAINT "chapter_renewal_keeps_renewalId_fkey" FOREIGN KEY ("renewalId") REFERENCES "one"."chapter_renewals"("id") ON DELETE CASCADE ON UPDATE CASCADE;
