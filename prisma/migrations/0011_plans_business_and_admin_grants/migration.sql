-- AlterTable
ALTER TABLE "PlanQuota" ADD COLUMN "maxSocials" INTEGER NOT NULL DEFAULT 4,
ALTER COLUMN "maxLinks" SET DEFAULT 15;

-- AlterTable
ALTER TABLE "SubscriptionPlan" ADD COLUMN "badgeEn" TEXT,
ADD COLUMN "descriptionEn" TEXT,
ADD COLUMN "featuresJson" JSONB,
ADD COLUMN "isPopular" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "AdminSubscriptionGrant" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "planId" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "billingCycle" TEXT NOT NULL,
    "startsAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMP(3),
    "grantedByAdminId" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "revokedByAdminId" TEXT,
    "revokedAt" TIMESTAMP(3),
    "revokeReason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AdminSubscriptionGrant_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "AdminSubscriptionGrant_userId_status_expiresAt_idx" ON "AdminSubscriptionGrant"("userId", "status", "expiresAt");

-- CreateIndex
CREATE INDEX "AdminSubscriptionGrant_planId_status_idx" ON "AdminSubscriptionGrant"("planId", "status");

-- CreateIndex
CREATE INDEX "UserSubscription_planId_status_idx" ON "UserSubscription"("planId", "status");

-- CreateIndex
CREATE INDEX "UserSubscription_status_currentPeriodEnd_idx" ON "UserSubscription"("status", "currentPeriodEnd");

-- AddForeignKey
ALTER TABLE "AdminSubscriptionGrant" ADD CONSTRAINT "AdminSubscriptionGrant_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AdminSubscriptionGrant" ADD CONSTRAINT "AdminSubscriptionGrant_planId_fkey" FOREIGN KEY ("planId") REFERENCES "SubscriptionPlan"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
