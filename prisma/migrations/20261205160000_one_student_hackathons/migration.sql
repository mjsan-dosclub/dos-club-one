-- CreateTable
CREATE TABLE "one"."interests" (
    "id" TEXT NOT NULL,
    "group" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "nameKey" TEXT NOT NULL,
    "description" TEXT,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "interests_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "one"."member_interests" (
    "memberId" TEXT NOT NULL,
    "interestId" TEXT NOT NULL,

    CONSTRAINT "member_interests_pkey" PRIMARY KEY ("memberId","interestId")
);

-- CreateTable
CREATE TABLE "one"."scraper_tags" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "nameKey" TEXT NOT NULL,
    "hackathons" INTEGER NOT NULL DEFAULT 0,
    "state" TEXT NOT NULL DEFAULT 'NEW',
    "interestId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "scraper_tags_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "one"."member_zing" (
    "memberId" TEXT NOT NULL,
    "skills" TEXT,
    "tech" TEXT,
    "rolesHave" TEXT,
    "rolesLearn" TEXT,
    "contribution" TEXT,
    "city" TEXT,
    "travel" TEXT,
    "linkedin" TEXT,
    "github" TEXT,
    "discord" TEXT,
    "useAnswers" BOOLEAN NOT NULL DEFAULT false,
    "showCard" BOOLEAN NOT NULL DEFAULT false,
    "removedAt" TIMESTAMP(3),
    "alertNewMatch" BOOLEAN NOT NULL DEFAULT true,
    "alertDeadline" BOOLEAN NOT NULL DEFAULT true,
    "alertRequests" BOOLEAN NOT NULL DEFAULT true,
    "alertWeekly" BOOLEAN NOT NULL DEFAULT false,
    "quietHours" BOOLEAN NOT NULL DEFAULT true,
    "dailyCap" BOOLEAN NOT NULL DEFAULT true,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "member_zing_pkey" PRIMARY KEY ("memberId")
);

-- CreateTable
CREATE TABLE "one"."hackathon_saves" (
    "memberId" TEXT NOT NULL,
    "hackathonId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "hackathon_saves_pkey" PRIMARY KEY ("memberId","hackathonId")
);

-- CreateTable
CREATE TABLE "one"."team_requests" (
    "id" TEXT NOT NULL,
    "fromId" TEXT NOT NULL,
    "toId" TEXT NOT NULL,
    "hackathonId" TEXT NOT NULL,
    "role" TEXT,
    "brings" TEXT,
    "why" TEXT,
    "state" TEXT NOT NULL DEFAULT 'PENDING',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "decidedAt" TIMESTAMP(3),

    CONSTRAINT "team_requests_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "one"."member_blocks" (
    "blockerId" TEXT NOT NULL,
    "blockedId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "member_blocks_pkey" PRIMARY KEY ("blockerId","blockedId")
);

-- CreateTable
CREATE TABLE "one"."member_reports" (
    "id" TEXT NOT NULL,
    "seq" SERIAL NOT NULL,
    "reporterId" TEXT NOT NULL,
    "reportedId" TEXT NOT NULL,
    "requestId" TEXT,
    "reason" TEXT NOT NULL,
    "state" TEXT NOT NULL DEFAULT 'NEW',
    "decision" TEXT,
    "note" TEXT,
    "decidedBy" TEXT,
    "decidedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "member_reports_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "interests_group_nameKey_key" ON "one"."interests"("group", "nameKey");

-- CreateIndex
CREATE UNIQUE INDEX "scraper_tags_nameKey_key" ON "one"."scraper_tags"("nameKey");

-- CreateIndex
CREATE INDEX "team_requests_toId_state_idx" ON "one"."team_requests"("toId", "state");

-- CreateIndex
CREATE UNIQUE INDEX "team_requests_fromId_toId_hackathonId_key" ON "one"."team_requests"("fromId", "toId", "hackathonId");

-- CreateIndex
CREATE INDEX "member_reports_state_idx" ON "one"."member_reports"("state");

-- AddForeignKey
ALTER TABLE "one"."member_interests" ADD CONSTRAINT "member_interests_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "one"."members"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "one"."member_interests" ADD CONSTRAINT "member_interests_interestId_fkey" FOREIGN KEY ("interestId") REFERENCES "one"."interests"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "one"."member_zing" ADD CONSTRAINT "member_zing_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "one"."members"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "one"."hackathon_saves" ADD CONSTRAINT "hackathon_saves_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "one"."members"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "one"."hackathon_saves" ADD CONSTRAINT "hackathon_saves_hackathonId_fkey" FOREIGN KEY ("hackathonId") REFERENCES "one"."hackathon_events"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "one"."team_requests" ADD CONSTRAINT "team_requests_fromId_fkey" FOREIGN KEY ("fromId") REFERENCES "one"."members"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "one"."team_requests" ADD CONSTRAINT "team_requests_toId_fkey" FOREIGN KEY ("toId") REFERENCES "one"."members"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "one"."team_requests" ADD CONSTRAINT "team_requests_hackathonId_fkey" FOREIGN KEY ("hackathonId") REFERENCES "one"."hackathon_events"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "one"."member_blocks" ADD CONSTRAINT "member_blocks_blockerId_fkey" FOREIGN KEY ("blockerId") REFERENCES "one"."members"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "one"."member_blocks" ADD CONSTRAINT "member_blocks_blockedId_fkey" FOREIGN KEY ("blockedId") REFERENCES "one"."members"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "one"."member_reports" ADD CONSTRAINT "member_reports_reporterId_fkey" FOREIGN KEY ("reporterId") REFERENCES "one"."members"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "one"."member_reports" ADD CONSTRAINT "member_reports_reportedId_fkey" FOREIGN KEY ("reportedId") REFERENCES "one"."members"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "one"."member_reports" ADD CONSTRAINT "member_reports_requestId_fkey" FOREIGN KEY ("requestId") REFERENCES "one"."team_requests"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- Confirmed interest lists (DC-100). Super Admin edits them on the Interest master.
INSERT INTO "one"."interests" ("id","group","name","nameKey") VALUES
  (gen_random_uuid()::text,'THEME','Social good','social good'),
  (gen_random_uuid()::text,'THEME','Education','education'),
  (gen_random_uuid()::text,'THEME','Health','health'),
  (gen_random_uuid()::text,'THEME','Climate and sustainability','climate and sustainability'),
  (gen_random_uuid()::text,'THEME','Smart cities','smart cities'),
  (gen_random_uuid()::text,'THEME','Agriculture','agriculture'),
  (gen_random_uuid()::text,'THEME','Fintech','fintech'),
  (gen_random_uuid()::text,'THEME','Open innovation','open innovation'),
  (gen_random_uuid()::text,'TECH','AI and ML','ai and ml'),
  (gen_random_uuid()::text,'TECH','Web','web'),
  (gen_random_uuid()::text,'TECH','Mobile','mobile'),
  (gen_random_uuid()::text,'TECH','Web3 and blockchain','web3 and blockchain'),
  (gen_random_uuid()::text,'TECH','IoT and hardware','iot and hardware'),
  (gen_random_uuid()::text,'TECH','Cybersecurity','cybersecurity'),
  (gen_random_uuid()::text,'TECH','Cloud and data','cloud and data'),
  (gen_random_uuid()::text,'TECH','AR/VR and gaming','ar/vr and gaming'),
  (gen_random_uuid()::text,'TECH','Open source','open source'),
  (gen_random_uuid()::text,'FORMAT','Online','online'),
  (gen_random_uuid()::text,'FORMAT','In person','in person'),
  (gen_random_uuid()::text,'FORMAT','Hybrid','hybrid'),
  (gen_random_uuid()::text,'LEVEL','Beginner-friendly','beginner-friendly');
