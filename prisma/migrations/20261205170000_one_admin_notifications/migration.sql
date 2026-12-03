-- CreateTable
CREATE TABLE "one"."admin_notifications" (
    "id" TEXT NOT NULL,
    "adminId" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "href" TEXT NOT NULL,
    "needsAction" BOOLEAN NOT NULL DEFAULT false,
    "taskKey" TEXT,
    "readAt" TIMESTAMP(3),
    "doneAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "admin_notifications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "one"."admin_notification_settings" (
    "adminId" TEXT NOT NULL,
    "retentionDays" INTEGER NOT NULL DEFAULT 90,
    "pushEnabled" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "admin_notification_settings_pkey" PRIMARY KEY ("adminId")
);

-- CreateTable
CREATE TABLE "one"."admin_push_subscriptions" (
    "id" TEXT NOT NULL,
    "adminId" TEXT NOT NULL,
    "endpoint" TEXT NOT NULL,
    "p256dh" TEXT NOT NULL,
    "auth" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "admin_push_subscriptions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "admin_notifications_adminId_createdAt_id_idx" ON "one"."admin_notifications"("adminId", "createdAt" DESC, "id" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "admin_notifications_adminId_taskKey_key" ON "one"."admin_notifications"("adminId", "taskKey");

-- CreateIndex
CREATE UNIQUE INDEX "admin_push_subscriptions_endpoint_key" ON "one"."admin_push_subscriptions"("endpoint");

-- CreateIndex
CREATE INDEX "admin_push_subscriptions_adminId_idx" ON "one"."admin_push_subscriptions"("adminId");

