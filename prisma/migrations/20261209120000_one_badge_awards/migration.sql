-- DC-254, DC-256: badges a student has earned. New table only, in schema one. The owner runs prod:migrate.
CREATE TABLE "one"."badge_awards" (
    "id" TEXT NOT NULL,
    "memberId" TEXT NOT NULL,
    "badgeKey" TEXT NOT NULL,
    "scope" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "earnedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "revokedAt" TIMESTAMP(3),
    "revokedReason" TEXT,
    "evidence" JSONB NOT NULL DEFAULT '{}',
    "policyVersion" TEXT NOT NULL,
    CONSTRAINT "badge_awards_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "badge_awards_memberId_badgeKey_scope_key" ON "one"."badge_awards"("memberId", "badgeKey", "scope");
CREATE INDEX "badge_awards_memberId_idx" ON "one"."badge_awards"("memberId");
ALTER TABLE "one"."badge_awards" ADD CONSTRAINT "badge_awards_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "one"."members"("id") ON DELETE CASCADE ON UPDATE CASCADE;
