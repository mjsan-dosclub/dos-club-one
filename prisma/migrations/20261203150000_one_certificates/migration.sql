-- M3c step 2 (DC-055): certificates, and the name a student confirms for them.
CREATE TYPE "one"."CertificateKind" AS ENUM ('PARTICIPATION', 'RECOGNITION');
CREATE TYPE "one"."CertificateStatus" AS ENUM ('ISSUED', 'REVOKED');

ALTER TABLE "one"."members" ADD COLUMN "certificateName" TEXT;
ALTER TABLE "one"."members" ADD COLUMN "certificateNameConfirmedAt" TIMESTAMP(3);

CREATE TABLE "one"."certificates" (
    "id" TEXT NOT NULL,
    "certificateId" TEXT NOT NULL,
    "kind" "one"."CertificateKind" NOT NULL DEFAULT 'PARTICIPATION',
    "status" "one"."CertificateStatus" NOT NULL DEFAULT 'ISSUED',
    "memberId" TEXT NOT NULL,
    "episodeId" INTEGER NOT NULL,
    "episodeNumber" INTEGER NOT NULL,
    "recipientName" TEXT NOT NULL,
    "certificateTitle" TEXT NOT NULL,
    "sessionDate" DATE NOT NULL,
    "seconds" INTEGER NOT NULL,
    "issuedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "issuedBy" TEXT,
    "revokedAt" TIMESTAMP(3),
    "revokedBy" TEXT,
    "revokedReason" TEXT,
    CONSTRAINT "certificates_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "certificates_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "one"."members"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "certificates_revoked_check" CHECK (("status" = 'REVOKED') = ("revokedAt" IS NOT NULL AND "revokedReason" IS NOT NULL))
);
CREATE UNIQUE INDEX "certificates_certificateId_key" ON "one"."certificates"("certificateId");
CREATE UNIQUE INDEX "certificates_memberId_episodeId_kind_key" ON "one"."certificates"("memberId", "episodeId", "kind");
CREATE INDEX "certificates_episodeId_idx" ON "one"."certificates"("episodeId");

-- Same lockdown as the other `one` tables: Row Level Security on, no policies.
ALTER TABLE "one"."certificates" ENABLE ROW LEVEL SECURITY;
