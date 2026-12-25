-- DC-366: DOS Club may give a college its term at no cost. Additive, schema one only. The owner runs prod:migrate.
ALTER TABLE "one"."chapters" ADD COLUMN "complimentary" BOOLEAN NOT NULL DEFAULT false;
