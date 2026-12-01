-- AlterTable
ALTER TABLE "one"."members" ADD COLUMN     "college" TEXT,
ADD COLUMN     "consentedAt" TIMESTAMP(3),
ADD COLUMN     "mobile" TEXT,
ADD COLUMN     "registeredAt" TIMESTAMP(3),
ADD COLUMN     "whatsappOptIn" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "yearOfStudy" TEXT;

-- AlterTable
ALTER TABLE "one"."member_sessions" ADD COLUMN     "previousId" TEXT,
ADD COLUMN     "replacedAt" TIMESTAMP(3);

-- CreateIndex
CREATE INDEX "member_sessions_previousId_idx" ON "one"."member_sessions"("previousId");

