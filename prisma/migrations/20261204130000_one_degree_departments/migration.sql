-- Which departments a degree offers (DC-075).
CREATE TABLE "one"."degree_departments" (
    "degreeId" TEXT NOT NULL,
    "departmentId" TEXT NOT NULL,
    CONSTRAINT "degree_departments_pkey" PRIMARY KEY ("degreeId","departmentId")
);
CREATE INDEX "degree_departments_departmentId_idx" ON "one"."degree_departments"("departmentId");
