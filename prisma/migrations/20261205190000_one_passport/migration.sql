-- DC-121..123: the Passport card (one per member).
CREATE TABLE "one"."passport_cards" (
    "id" TEXT NOT NULL,
    "memberId" TEXT NOT NULL,
    "passportId" TEXT NOT NULL,
    "issuedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "showEmail" BOOLEAN NOT NULL DEFAULT false,
    "showMobile" BOOLEAN NOT NULL DEFAULT false,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "passport_cards_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "passport_cards_memberId_key" ON "one"."passport_cards"("memberId");
CREATE UNIQUE INDEX "passport_cards_passportId_key" ON "one"."passport_cards"("passportId");

ALTER TABLE "one"."passport_cards" ADD CONSTRAINT "passport_cards_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "one"."members"("id") ON DELETE CASCADE ON UPDATE CASCADE;
