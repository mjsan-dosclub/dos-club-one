-- DC-201: offline renewals of a college chapter (boards 97, 98). The owner runs prod:migrate.
ALTER TABLE "one"."chapters" ADD COLUMN "accessUntil" DATE;

CREATE TABLE "one"."chapter_renewals" (
    "id" TEXT NOT NULL,
    "chapterId" TEXT NOT NULL,
    "termStart" DATE NOT NULL,
    "termEnd" DATE NOT NULL,
    "seats" INTEGER NOT NULL,
    "amountDue" INTEGER NOT NULL,
    "amountReceived" INTEGER NOT NULL,
    "paidOn" DATE NOT NULL,
    "reference" TEXT NOT NULL,
    "note" TEXT,
    "flagged" BOOLEAN NOT NULL DEFAULT false,
    "recordedBy" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "chapter_renewals_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "chapter_renewals_chapterId_createdAt_idx" ON "one"."chapter_renewals"("chapterId", "createdAt");
ALTER TABLE "one"."chapter_renewals" ADD CONSTRAINT "chapter_renewals_chapterId_fkey" FOREIGN KEY ("chapterId") REFERENCES "one"."chapters"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "one"."chapter_notices" (
    "id" TEXT NOT NULL,
    "chapterId" TEXT NOT NULL,
    "termEnd" DATE NOT NULL,
    "daysLeft" INTEGER NOT NULL,
    "sentAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "bounced" BOOLEAN NOT NULL DEFAULT false,
    CONSTRAINT "chapter_notices_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "chapter_notices_chapterId_termEnd_daysLeft_key" ON "one"."chapter_notices"("chapterId", "termEnd", "daysLeft");
ALTER TABLE "one"."chapter_notices" ADD CONSTRAINT "chapter_notices_chapterId_fkey" FOREIGN KEY ("chapterId") REFERENCES "one"."chapters"("id") ON DELETE CASCADE ON UPDATE CASCADE;
