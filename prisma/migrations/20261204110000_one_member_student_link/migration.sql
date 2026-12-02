-- Skills area for One students (DC-072): degree and department from the masters, and the link to the Skills (Student) record.
ALTER TABLE "one"."members" ADD COLUMN "degreeId" TEXT;
ALTER TABLE "one"."members" ADD COLUMN "departmentId" TEXT;
ALTER TABLE "one"."members" ADD COLUMN "studentId" TEXT;
CREATE UNIQUE INDEX "members_studentId_key" ON "one"."members"("studentId");
