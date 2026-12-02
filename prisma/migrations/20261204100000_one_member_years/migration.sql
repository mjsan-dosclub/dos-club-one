-- Mandatory profile years (DC-069, DC-070). Nullable so existing rows stay valid; the app gate asks for them.
ALTER TABLE "one"."members" ADD COLUMN "courseStartYear" INTEGER;
ALTER TABLE "one"."members" ADD COLUMN "passOutYear" INTEGER;
