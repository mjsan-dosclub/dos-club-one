-- DC-206: the SES message id of a renewal reminder, so a bounce can flag it on board 97. The owner runs prod:migrate.
ALTER TABLE "one"."chapter_notices" ADD COLUMN "providerMessageId" TEXT;
CREATE UNIQUE INDEX "chapter_notices_providerMessageId_key" ON "one"."chapter_notices"("providerMessageId");
