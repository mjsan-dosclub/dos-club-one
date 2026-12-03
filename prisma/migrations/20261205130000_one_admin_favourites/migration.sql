-- Pinned menu entries per Super Admin (DC-090).
CREATE TABLE "one"."admin_favourites" (
    "id" TEXT NOT NULL,
    "adminId" TEXT NOT NULL,
    "href" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "admin_favourites_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "admin_favourites_adminId_href_key" ON "one"."admin_favourites"("adminId", "href");
