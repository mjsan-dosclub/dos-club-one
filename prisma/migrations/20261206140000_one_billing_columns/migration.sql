-- DC-197: three fields board 101 draws that billing_settings did not have. The owner runs prod:migrate.
ALTER TABLE "one"."billing_settings" ADD COLUMN "gatewayEnabled" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "one"."billing_settings" ADD COLUMN "contactEmail" TEXT;
ALTER TABLE "one"."billing_settings" ADD COLUMN "receiptGstin" TEXT;
