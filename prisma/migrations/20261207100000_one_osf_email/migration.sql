-- DC-231: One sends every email for the OSF site. New tables only, in schema one. The owner runs prod:migrate.
CREATE TYPE "one"."OsfEmailStatus" AS ENUM ('QUEUED', 'SENT', 'DELIVERED', 'BOUNCED', 'COMPLAINED', 'SUPPRESSED', 'UNSUBSCRIBED', 'FAILED');

CREATE TABLE "one"."osf_emails" (
    "id" TEXT NOT NULL,
    "idempotencyKey" TEXT NOT NULL,
    "template" TEXT NOT NULL,
    "campaignId" TEXT,
    "status" "one"."OsfEmailStatus" NOT NULL DEFAULT 'QUEUED',
    "providerMessageId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "osf_emails_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "osf_emails_idempotencyKey_key" ON "one"."osf_emails"("idempotencyKey");
CREATE UNIQUE INDEX "osf_emails_providerMessageId_key" ON "one"."osf_emails"("providerMessageId");
CREATE INDEX "osf_emails_campaignId_status_idx" ON "one"."osf_emails"("campaignId", "status");

CREATE TABLE "one"."osf_campaigns" (
    "id" TEXT NOT NULL,
    "campaignId" TEXT NOT NULL,
    "subject" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "osf_campaigns_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "osf_campaigns_campaignId_key" ON "one"."osf_campaigns"("campaignId");

CREATE TABLE "one"."corporate_payments" (
    "id" TEXT NOT NULL,
    "paymentRef" TEXT NOT NULL,
    "company" TEXT NOT NULL,
    "contact" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "mobile" TEXT NOT NULL,
    "gstin" TEXT,
    "price" INTEGER NOT NULL,
    "gatewayCharge" DECIMAL(12,2) NOT NULL,
    "amountRupees" DECIMAL(12,2) NOT NULL,
    "paidOn" DATE NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "corporate_payments_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "corporate_payments_paymentRef_key" ON "one"."corporate_payments"("paymentRef");
