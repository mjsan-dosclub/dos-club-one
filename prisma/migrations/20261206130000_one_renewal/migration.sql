-- DC-191: rate card and receipt details (one row), master's claims with the ID card, and renewal payments. Rate card values are the owner's (DC-162, DC-163).
CREATE TYPE "one"."ClaimStatus" AS ENUM ('UNDER_REVIEW', 'APPROVED', 'NOT_APPROVED');
CREATE TYPE "one"."RenewalStatus" AS ENUM ('CONFIRMING', 'PAID', 'NOT_PAID', 'CANCELLED');

CREATE TABLE "one"."billing_settings" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "studyingPrice" INTEGER NOT NULL,
    "passedUnderOnePrice" INTEGER NOT NULL,
    "passedOverOnePrice" INTEGER NOT NULL,
    "corporatePrice" INTEGER NOT NULL,
    "gatewayPercent" DECIMAL(5,2) NOT NULL,
    "gstEnabled" BOOLEAN NOT NULL DEFAULT false,
    "gstin" TEXT,
    "gstRate" DECIMAL(5,2),
    "legalName" TEXT,
    "address" TEXT,
    "updatedBy" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "billing_settings_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "billing_settings_single_row" CHECK ("id" = 1)
);
INSERT INTO "one"."billing_settings" ("id", "studyingPrice", "passedUnderOnePrice", "passedOverOnePrice", "corporatePrice", "gatewayPercent") VALUES (1, 1000, 2500, 5000, 25000, 3);

CREATE TABLE "one"."masters_claims" (
    "id" TEXT NOT NULL,
    "memberId" TEXT NOT NULL,
    "degreeLevel" TEXT NOT NULL,
    "status" "one"."ClaimStatus" NOT NULL DEFAULT 'UNDER_REVIEW',
    "reason" TEXT,
    "fileName" TEXT NOT NULL,
    "mime" TEXT NOT NULL,
    "sizeBytes" INTEGER NOT NULL,
    "submittedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "reviewedAt" TIMESTAMP(3),
    "reviewedBy" TEXT,
    CONSTRAINT "masters_claims_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "masters_claims_memberId_submittedAt_idx" ON "one"."masters_claims"("memberId", "submittedAt");
CREATE INDEX "masters_claims_status_submittedAt_idx" ON "one"."masters_claims"("status", "submittedAt");

CREATE TABLE "one"."masters_claim_data" (
    "claimId" TEXT NOT NULL,
    "bytes" BYTEA NOT NULL,
    CONSTRAINT "masters_claim_data_pkey" PRIMARY KEY ("claimId")
);

CREATE TABLE "one"."membership_renewals" (
    "id" TEXT NOT NULL,
    "memberId" TEXT NOT NULL,
    "termStart" DATE NOT NULL,
    "termEnd" DATE NOT NULL,
    "tier" TEXT NOT NULL,
    "price" DECIMAL(10,2) NOT NULL,
    "gatewayCharge" DECIMAL(10,2) NOT NULL,
    "total" DECIMAL(10,2) NOT NULL,
    "status" "one"."RenewalStatus" NOT NULL DEFAULT 'CONFIRMING',
    "reference" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "paidAt" TIMESTAMP(3),
    CONSTRAINT "membership_renewals_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "membership_renewals_memberId_createdAt_idx" ON "one"."membership_renewals"("memberId", "createdAt");

ALTER TABLE "one"."masters_claims" ADD CONSTRAINT "masters_claims_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "one"."members"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "one"."masters_claim_data" ADD CONSTRAINT "masters_claim_data_claimId_fkey" FOREIGN KEY ("claimId") REFERENCES "one"."masters_claims"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "one"."membership_renewals" ADD CONSTRAINT "membership_renewals_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "one"."members"("id") ON DELETE CASCADE ON UPDATE CASCADE;
