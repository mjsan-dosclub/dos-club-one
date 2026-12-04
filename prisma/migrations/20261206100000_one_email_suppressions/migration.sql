-- DC-157: addresses that bounced for good or complained are never sent to again.
CREATE TABLE "one"."email_suppressions" (
    "id" TEXT NOT NULL,
    "emailKey" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "bounceType" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "email_suppressions_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "email_suppressions_emailKey_key" ON "one"."email_suppressions"("emailKey");
