-- Hackathon events and rewards (DC-095).
CREATE TABLE "one"."hackathon_events" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "organizer" TEXT NOT NULL,
    "officialUrl" TEXT NOT NULL,
    "description" TEXT,
    "bannerUrl" TEXT,
    "format" TEXT NOT NULL,
    "regStatus" TEXT NOT NULL,
    "city" TEXT,
    "country" TEXT,
    "startsOn" DATE NOT NULL,
    "endsOn" DATE NOT NULL,
    "regDeadline" DATE,
    "prizeKind" TEXT NOT NULL DEFAULT 'NOT_ANNOUNCED',
    "currency" TEXT,
    "prizeValue" DECIMAL(14,2),
    "goodies" BOOLEAN NOT NULL DEFAULT false,
    "source" TEXT NOT NULL DEFAULT 'MANUAL',
    "state" TEXT NOT NULL DEFAULT 'NEEDS_REVIEW',
    "createdBy" TEXT,
    "approvedBy" TEXT,
    "approvedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "hackathon_events_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "hackathon_events_officialUrl_key" ON "one"."hackathon_events"("officialUrl");
CREATE INDEX "hackathon_events_state_startsOn_idx" ON "one"."hackathon_events"("state", "startsOn");
CREATE TABLE "one"."hackathon_rewards" (
    "id" TEXT NOT NULL,
    "eventId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "details" TEXT,
    CONSTRAINT "hackathon_rewards_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "hackathon_rewards_eventId_idx" ON "one"."hackathon_rewards"("eventId");
ALTER TABLE "one"."hackathon_rewards" ADD CONSTRAINT "hackathon_rewards_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "one"."hackathon_events"("id") ON DELETE CASCADE ON UPDATE CASCADE;
