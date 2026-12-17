-- AlterTable: Add extensible NFC visual customization config
ALTER TABLE "NfcCard" ADD COLUMN "designConfig" JSONB;
