-- Integrity, idempotency, trackingUrl, and webhook correlation keys for NfcCardOrder
ALTER TABLE "NfcCardOrder" ADD COLUMN IF NOT EXISTS "trackingUrl" TEXT;
ALTER TABLE "NfcCardOrder" ADD COLUMN IF NOT EXISTS "clientReferenceId" TEXT;
ALTER TABLE "NfcCardOrder" ADD COLUMN IF NOT EXISTS "idempotencyKey" TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS "NfcCardOrder_clientReferenceId_key" ON "NfcCardOrder"("clientReferenceId");
CREATE UNIQUE INDEX IF NOT EXISTS "NfcCardOrder_userId_idempotencyKey_key" ON "NfcCardOrder"("userId", "idempotencyKey");
