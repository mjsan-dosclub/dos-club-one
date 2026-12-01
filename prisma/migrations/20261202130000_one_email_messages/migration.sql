-- CreateEnum
CREATE TYPE "one"."EmailStatus" AS ENUM ('SENT', 'BOUNCED', 'FAILED');

-- CreateTable
CREATE TABLE "one"."email_messages" (
    "id" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "providerMessageId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "memberId" TEXT NOT NULL,
    "status" "one"."EmailStatus" NOT NULL DEFAULT 'SENT',
    "bounceType" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "email_messages_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "email_messages_providerMessageId_key" ON "one"."email_messages"("providerMessageId");

-- CreateIndex
CREATE INDEX "email_messages_memberId_idx" ON "one"."email_messages"("memberId");

-- AddForeignKey
ALTER TABLE "one"."email_messages" ADD CONSTRAINT "email_messages_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "one"."members"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Same lockdown as the other `one` tables: Row Level Security on, no policies.
ALTER TABLE "one"."email_messages" ENABLE ROW LEVEL SECURITY;
