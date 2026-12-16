-- AlterTable: PaymentGateway fixed fee currency
ALTER TABLE "PaymentGateway" ADD COLUMN "feeFixedCurrency" TEXT NOT NULL DEFAULT 'SAR';
UPDATE "PaymentGateway"
SET "feeFixedCurrency" = CASE
  WHEN "code" = 'fawry' THEN 'EGP'
  WHEN "code" IN ('stripe', 'paypal') THEN 'USD'
  ELSE 'SAR'
END;

-- AlterTable: CurrencyConfig metadata, lock, and FX provenance
ALTER TABLE "CurrencyConfig"
  ADD COLUMN "nameEn" TEXT,
  ADD COLUMN "symbolEn" TEXT,
  ADD COLUMN "isRateLocked" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "fxRateSource" TEXT NOT NULL DEFAULT 'AUTO',
  ADD COLUMN "fxRateUpdatedAt" TIMESTAMP(3);

-- Backfill known seeded currency English labels and lock USD = 1.0
UPDATE "CurrencyConfig"
SET
  "nameEn" = CASE "code"
    WHEN 'SAR' THEN 'Saudi Riyal'
    WHEN 'AED' THEN 'UAE Dirham'
    WHEN 'KWD' THEN 'Kuwaiti Dinar'
    WHEN 'EGP' THEN 'Egyptian Pound'
    WHEN 'USD' THEN 'US Dollar'
    WHEN 'EUR' THEN 'Euro'
    ELSE "nameEn"
  END,
  "symbolEn" = CASE "code"
    WHEN 'SAR' THEN 'SAR'
    WHEN 'AED' THEN 'AED'
    WHEN 'KWD' THEN 'KWD'
    WHEN 'EGP' THEN 'EGP'
    WHEN 'USD' THEN 'USD'
    WHEN 'EUR' THEN 'EUR'
    ELSE "code"
  END,
  "isRateLocked" = CASE WHEN "code" = 'USD' THEN true ELSE "isRateLocked" END,
  "fxRateSource" = CASE WHEN "code" = 'USD' THEN 'SEED' ELSE "fxRateSource" END;

-- Clean up any duplicate base currency flags before enforcing partial unique index
UPDATE "CurrencyConfig"
SET "isBaseCurrency" = false
WHERE "isBaseCurrency" = true
  AND "code" <> COALESCE(
    (SELECT "code" FROM "CurrencyConfig" WHERE "isBaseCurrency" = true AND "code" = 'SAR' LIMIT 1),
    (SELECT "code" FROM "CurrencyConfig" WHERE "isBaseCurrency" = true ORDER BY "code" ASC LIMIT 1)
  );

-- Partial Unique Index: at most 1 official base currency across CurrencyConfig
CREATE UNIQUE INDEX "CurrencyConfig_single_base_currency_idx"
  ON "CurrencyConfig" ("isBaseCurrency")
  WHERE "isBaseCurrency" = true;

-- AlterTable: Coupon currencies
ALTER TABLE "PromotionCoupon" ADD COLUMN "currency" TEXT;
UPDATE "PromotionCoupon" SET "currency" = 'SAR' WHERE "discountType" = 'FIXED_AMOUNT' AND "currency" IS NULL;

ALTER TABLE "CreatorCoupon" ADD COLUMN "currency" TEXT;
UPDATE "CreatorCoupon" cc
SET "currency" = COALESCE(
  (SELECT dp."currency" FROM "DigitalProduct" dp WHERE dp."id" = cc."productId"),
  'SAR'
)
WHERE cc."discountType" = 'FIXED' AND cc."currency" IS NULL;

-- AlterTable: AppointmentBooking currency + backfill from ConsultationService + FX snapshots
ALTER TABLE "AppointmentBooking"
  ADD COLUMN "currency" TEXT NOT NULL DEFAULT 'SAR',
  ADD COLUMN "presentmentCurrency" TEXT,
  ADD COLUMN "presentmentAmount" DOUBLE PRECISION,
  ADD COLUMN "settlementCurrency" TEXT,
  ADD COLUMN "settlementAmount" DOUBLE PRECISION,
  ADD COLUMN "baseCurrency" TEXT,
  ADD COLUMN "baseAmount" DOUBLE PRECISION,
  ADD COLUMN "fxRateApplied" DOUBLE PRECISION;

UPDATE "AppointmentBooking" ab
SET "currency" = cs."currency"
FROM "ConsultationService" cs
WHERE ab."serviceId" = cs."id";

-- AlterTable: Nullable FX snapshot columns on commerce & ledger entities
ALTER TABLE "FinancialInvoice"
  ADD COLUMN "presentmentCurrency" TEXT,
  ADD COLUMN "presentmentAmount" DOUBLE PRECISION,
  ADD COLUMN "settlementCurrency" TEXT,
  ADD COLUMN "settlementAmount" DOUBLE PRECISION,
  ADD COLUMN "baseCurrency" TEXT,
  ADD COLUMN "baseAmount" DOUBLE PRECISION,
  ADD COLUMN "fxRateApplied" DOUBLE PRECISION;

ALTER TABLE "PayoutRequest"
  ADD COLUMN "presentmentCurrency" TEXT,
  ADD COLUMN "presentmentAmount" DOUBLE PRECISION,
  ADD COLUMN "settlementCurrency" TEXT,
  ADD COLUMN "settlementAmount" DOUBLE PRECISION,
  ADD COLUMN "baseCurrency" TEXT,
  ADD COLUMN "baseAmount" DOUBLE PRECISION,
  ADD COLUMN "fxRateApplied" DOUBLE PRECISION;

ALTER TABLE "DigitalOrder"
  ADD COLUMN "presentmentCurrency" TEXT,
  ADD COLUMN "presentmentAmount" DOUBLE PRECISION,
  ADD COLUMN "settlementCurrency" TEXT,
  ADD COLUMN "settlementAmount" DOUBLE PRECISION,
  ADD COLUMN "baseCurrency" TEXT,
  ADD COLUMN "baseAmount" DOUBLE PRECISION,
  ADD COLUMN "fxRateApplied" DOUBLE PRECISION;

ALTER TABLE "CreatorLedgerEntry"
  ADD COLUMN "presentmentCurrency" TEXT,
  ADD COLUMN "presentmentAmount" DOUBLE PRECISION,
  ADD COLUMN "settlementCurrency" TEXT,
  ADD COLUMN "settlementAmount" DOUBLE PRECISION,
  ADD COLUMN "baseCurrency" TEXT,
  ADD COLUMN "baseAmount" DOUBLE PRECISION,
  ADD COLUMN "fxRateApplied" DOUBLE PRECISION;

ALTER TABLE "NfcCardOrder"
  ADD COLUMN "presentmentCurrency" TEXT,
  ADD COLUMN "presentmentAmount" DOUBLE PRECISION,
  ADD COLUMN "settlementCurrency" TEXT,
  ADD COLUMN "settlementAmount" DOUBLE PRECISION,
  ADD COLUMN "baseCurrency" TEXT,
  ADD COLUMN "baseAmount" DOUBLE PRECISION,
  ADD COLUMN "fxRateApplied" DOUBLE PRECISION;

ALTER TABLE "AffiliateConversion"
  ADD COLUMN "presentmentCurrency" TEXT,
  ADD COLUMN "presentmentAmount" DOUBLE PRECISION,
  ADD COLUMN "settlementCurrency" TEXT,
  ADD COLUMN "settlementAmount" DOUBLE PRECISION,
  ADD COLUMN "baseCurrency" TEXT,
  ADD COLUMN "baseAmount" DOUBLE PRECISION,
  ADD COLUMN "fxRateApplied" DOUBLE PRECISION;
