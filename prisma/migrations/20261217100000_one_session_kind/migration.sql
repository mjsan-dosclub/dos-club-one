-- DC-361: a student may be signed in on one browser and one phone at the same time. One session of each kind. Schema one only. The owner runs prod:migrate.
ALTER TABLE "one"."member_sessions" ADD COLUMN "kind" TEXT NOT NULL DEFAULT 'WEB';
-- Phone sessions last 30 days and browser ones 8 hours, so an existing long session is a phone one.
UPDATE "one"."member_sessions" SET "kind" = 'PHONE' WHERE "expiresAt" - "createdAt" > INTERVAL '1 day';
DROP INDEX "one"."member_sessions_memberId_key";
CREATE UNIQUE INDEX "member_sessions_memberId_kind_key" ON "one"."member_sessions"("memberId", "kind");
