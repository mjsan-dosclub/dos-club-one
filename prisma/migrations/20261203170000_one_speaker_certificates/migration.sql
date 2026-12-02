-- M3c step 3 (DC-053 I): Recognition certificates go to the speakers of an event (osf.speakers, no foreign key across schemas).
ALTER TABLE "one"."certificates" ALTER COLUMN "memberId" DROP NOT NULL;
ALTER TABLE "one"."certificates" ADD COLUMN "speakerId" INTEGER;
ALTER TABLE "one"."certificates" ADD CONSTRAINT "certificates_recipient_check" CHECK (
  ("kind" = 'PARTICIPATION' AND "memberId" IS NOT NULL AND "speakerId" IS NULL) OR
  ("kind" = 'RECOGNITION' AND "speakerId" IS NOT NULL AND "memberId" IS NULL)
);
CREATE UNIQUE INDEX "certificates_speakerId_episodeId_kind_key" ON "one"."certificates"("speakerId", "episodeId", "kind");
