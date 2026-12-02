-- Browser push for students on One's own site (DC-076).
ALTER TABLE "one"."nudges" ADD COLUMN "pushedAt" TIMESTAMP(3);
CREATE TABLE "one"."member_push_subscriptions" (
    "id" TEXT NOT NULL,
    "memberId" TEXT NOT NULL,
    "endpoint" TEXT NOT NULL,
    "p256dh" TEXT NOT NULL,
    "auth" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "member_push_subscriptions_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "member_push_subscriptions_endpoint_key" ON "one"."member_push_subscriptions"("endpoint");
CREATE INDEX "member_push_subscriptions_memberId_idx" ON "one"."member_push_subscriptions"("memberId");
ALTER TABLE "one"."member_push_subscriptions" ADD CONSTRAINT "member_push_subscriptions_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "one"."members"("id") ON DELETE CASCADE ON UPDATE CASCADE;
