-- In-app nudges for students (N06, DC-074).
CREATE TABLE "one"."nudges" (
    "id" TEXT NOT NULL,
    "memberId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "href" TEXT NOT NULL,
    "meta" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "dismissedAt" TIMESTAMP(3),
    CONSTRAINT "nudges_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "nudges_memberId_key_key" ON "one"."nudges"("memberId", "key");
CREATE INDEX "nudges_memberId_dismissedAt_idx" ON "one"."nudges"("memberId", "dismissedAt");
ALTER TABLE "one"."nudges" ADD CONSTRAINT "nudges_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "one"."members"("id") ON DELETE CASCADE ON UPDATE CASCADE;
