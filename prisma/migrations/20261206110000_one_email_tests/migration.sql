-- DC-159: test emails a Super Admin sends to check delivery.
CREATE TABLE "one"."email_tests" (
    "id" TEXT NOT NULL,
    "toEmail" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "detail" TEXT,
    "providerMessageId" TEXT,
    "sentById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "email_tests_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "email_tests_providerMessageId_key" ON "one"."email_tests"("providerMessageId");
CREATE INDEX "email_tests_createdAt_idx" ON "one"."email_tests"("createdAt");
