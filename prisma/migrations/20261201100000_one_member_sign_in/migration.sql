-- M1: student sign-in tables in their own schema `one` (CLAUDE.md §7). Nothing in `public` or any OSF table is touched.
-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "one";

-- CreateEnum
CREATE TYPE "one"."MemberStatus" AS ENUM ('INVITED', 'ACTIVE', 'DEACTIVATED');

-- CreateEnum
CREATE TYPE "one"."IdentityProvider" AS ENUM ('GOOGLE', 'MICROSOFT', 'GITHUB');

-- CreateTable
CREATE TABLE "one"."members" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "emailKey" TEXT NOT NULL,
    "status" "one"."MemberStatus" NOT NULL DEFAULT 'INVITED',
    "activatedAt" TIMESTAMP(3),
    "deactivatedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "members_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "one"."identity_links" (
    "id" TEXT NOT NULL,
    "memberId" TEXT NOT NULL,
    "provider" "one"."IdentityProvider" NOT NULL,
    "providerUserId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "identity_links_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "one"."invites" (
    "id" TEXT NOT NULL,
    "memberId" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "usedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "invites_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "one"."member_sessions" (
    "id" TEXT NOT NULL,
    "memberId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastSeenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "ip" TEXT,
    "userAgent" TEXT,

    CONSTRAINT "member_sessions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "members_emailKey_key" ON "one"."members"("emailKey");

-- CreateIndex
CREATE UNIQUE INDEX "identity_links_provider_providerUserId_key" ON "one"."identity_links"("provider", "providerUserId");

-- CreateIndex
CREATE UNIQUE INDEX "identity_links_memberId_provider_key" ON "one"."identity_links"("memberId", "provider");

-- CreateIndex
CREATE UNIQUE INDEX "invites_tokenHash_key" ON "one"."invites"("tokenHash");

-- CreateIndex
CREATE INDEX "invites_memberId_idx" ON "one"."invites"("memberId");

-- CreateIndex
CREATE UNIQUE INDEX "member_sessions_memberId_key" ON "one"."member_sessions"("memberId");

-- AddForeignKey
ALTER TABLE "one"."identity_links" ADD CONSTRAINT "identity_links_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "one"."members"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "one"."invites" ADD CONSTRAINT "invites_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "one"."members"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "one"."member_sessions" ADD CONSTRAINT "member_sessions_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "one"."members"("id") ON DELETE CASCADE ON UPDATE CASCADE;

