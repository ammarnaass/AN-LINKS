-- Add optional admin-managed Physical NFC Card product, pricing & shipping configuration
ALTER TABLE "PlatformSetting" ADD COLUMN IF NOT EXISTS "nfcProductConfig" JSONB;
