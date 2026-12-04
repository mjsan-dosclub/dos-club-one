-- DC-171: every internship program names a mentor (the client coordinator or the client). Existing programs keep an empty name.
ALTER TABLE "internship_programs" ADD COLUMN "mentorName" TEXT NOT NULL DEFAULT '';
