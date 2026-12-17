-- AlterTable: Global user currency preference & seeded/sandbox analytics hygiene
ALTER TABLE "User"
  ADD COLUMN "preferredCurrency" TEXT,
  ADD COLUMN "isSeeded" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "DailyLinkStat"
  ADD COLUMN "isSeeded" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "DailyProfileStat"
  ADD COLUMN "isSeeded" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "UserSubscription"
  ADD COLUMN "isSandbox" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "FinancialInvoice"
  ADD COLUMN "isSandbox" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "PlatformSetting"
  ADD COLUMN "autoDetectVisitorCurrency" BOOLEAN NOT NULL DEFAULT false;

-- CreateIndex
CREATE INDEX "FinancialInvoice_status_isSandbox_createdAt_idx" ON "FinancialInvoice"("status", "isSandbox", "createdAt");
