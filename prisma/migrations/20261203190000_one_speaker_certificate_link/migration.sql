-- Speaker recognition certificates are sent to the speaker as a private link (owner, chat 2 Dec). Only a hash of the link's token is stored.
ALTER TABLE "one"."certificates" ADD COLUMN "linkTokenHash" TEXT;
ALTER TABLE "one"."certificates" ADD COLUMN "linkSentTo" TEXT;
ALTER TABLE "one"."certificates" ADD COLUMN "linkSentAt" TIMESTAMP(3);
CREATE UNIQUE INDEX "certificates_linkTokenHash_key" ON "one"."certificates"("linkTokenHash");
