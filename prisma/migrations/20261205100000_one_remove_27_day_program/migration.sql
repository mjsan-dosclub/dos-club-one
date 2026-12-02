-- DC-083: the 27-Day Program is removed for good (owner approved the drop in chat, 2 Dec 2026).
-- Drops the three tables and the enum that only it used. Children first.
DROP TABLE "public"."attendance";
DROP TABLE "public"."workshop_sessions";
DROP TABLE "public"."ontology_workshops";
DROP TYPE "public"."AttendanceStatus";
