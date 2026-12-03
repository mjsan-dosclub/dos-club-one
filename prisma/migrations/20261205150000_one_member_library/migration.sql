-- Member knowledge library (DC-096).
CREATE TABLE "one"."library_files" (
    "id" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "label" TEXT,
    "chapterId" TEXT,
    "consent" BOOLEAN NOT NULL DEFAULT false,
    "fileName" TEXT NOT NULL,
    "mime" TEXT NOT NULL,
    "sizeBytes" INTEGER NOT NULL,
    "extractedText" TEXT,
    "rows" INTEGER,
    "linked" INTEGER,
    "createdBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "library_files_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "library_files_createdAt_idx" ON "one"."library_files"("createdAt");
CREATE TABLE "one"."library_file_data" (
    "fileId" TEXT NOT NULL,
    "bytes" BYTEA NOT NULL,
    CONSTRAINT "library_file_data_pkey" PRIMARY KEY ("fileId")
);
CREATE TABLE "one"."library_uses" (
    "key" TEXT NOT NULL,
    "enabled" BOOLEAN NOT NULL,
    "updatedBy" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "library_uses_pkey" PRIMARY KEY ("key")
);
ALTER TABLE "one"."library_files" ADD CONSTRAINT "library_files_chapterId_fkey" FOREIGN KEY ("chapterId") REFERENCES "one"."chapters"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "one"."library_file_data" ADD CONSTRAINT "library_file_data_fileId_fkey" FOREIGN KEY ("fileId") REFERENCES "one"."library_files"("id") ON DELETE CASCADE ON UPDATE CASCADE;
