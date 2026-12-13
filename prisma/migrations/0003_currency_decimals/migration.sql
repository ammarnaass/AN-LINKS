-- AlterTable
ALTER TABLE "CurrencyConfig" ADD COLUMN "decimals" INTEGER NOT NULL DEFAULT 2;

-- Seed the ISO 4217 exponent for the currencies that are not two-decimal.
UPDATE "CurrencyConfig" SET "decimals" = 3 WHERE "code" IN ('BHD', 'IQD', 'JOD', 'KWD', 'LYD', 'OMR', 'TND');
UPDATE "CurrencyConfig" SET "decimals" = 0 WHERE "code" IN ('BIF', 'CLP', 'DJF', 'GNF', 'ISK', 'JPY', 'KMF', 'KRW', 'PYG', 'RWF', 'UGX', 'UYI', 'VND', 'VUV', 'XAF', 'XOF', 'XPF');

-- The 0..3 range is enforced in application code (`currencyDecimals`), not as a
-- CHECK constraint: Prisma cannot express CHECK in schema.prisma, so adding one
-- here would make the migration permanently look drifted.
