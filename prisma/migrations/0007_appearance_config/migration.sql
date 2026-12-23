-- Add optional JSON appearanceConfig column for full-page live appearance customization
ALTER TABLE "Profile" ADD COLUMN IF NOT EXISTS "appearanceConfig" JSONB;
