-- "Remind me by email" on the Chapter-not-active card (DC-087).
CREATE TABLE "one"."chapter_start_reminders" (
    "id" TEXT NOT NULL,
    "memberId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "sentAt" TIMESTAMP(3),
    CONSTRAINT "chapter_start_reminders_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "chapter_start_reminders_memberId_key" ON "one"."chapter_start_reminders"("memberId");
ALTER TABLE "one"."chapter_start_reminders" ADD CONSTRAINT "chapter_start_reminders_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "one"."members"("id") ON DELETE CASCADE ON UPDATE CASCADE;
