-- DC-203: a student not kept at the college's renewal expires on the new term's start date (board 96). The owner runs prod:migrate.
ALTER TABLE "one"."members" ADD COLUMN "expiresOn" DATE;
