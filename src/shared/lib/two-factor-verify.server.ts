import crypto from "node:crypto";
import { verifySync } from "otplib";
import { prisma } from "@/shared/db";
import { encryptSecret, decryptSecret } from "@/shared/lib/crypto";

const TOTP_REPLAY_TTL_MS = 120_000;
const usedTotpCache = new Map<string, number>();

async function claimTotpReplaySlot(userId: string, token: string): Promise<boolean> {
  const tokenHash = crypto.createHash("sha256").update(token).digest("hex");
  const slotKey = `totp:used:${userId}:${tokenHash}`;
  const now = Date.now();

  const redisUrl = process.env.UPSTASH_REDIS_REST_URL?.trim();
  const redisToken = process.env.UPSTASH_REDIS_REST_TOKEN?.trim();
  if (redisUrl && redisToken) {
    try {
      const res = await fetch(
        `${redisUrl.replace(/\/$/, "")}/set/${encodeURIComponent(slotKey)}/1/EX/120/NX`,
        {
          method: "POST",
          signal: AbortSignal.timeout(1000),
          headers: { Authorization: `Bearer ${redisToken}` },
        }
      );
      if (res.ok) {
        const body = (await res.json()) as { result?: string | null };
        if (body.result === null) return false;
      }
    } catch {
      // Fall through to local replay guard
    }
  }

  for (const [k, expiresAt] of usedTotpCache.entries()) {
    if (expiresAt <= now) usedTotpCache.delete(k);
  }
  const existingExp = usedTotpCache.get(slotKey);
  if (existingExp && existingExp > now) {
    return false;
  }
  if (usedTotpCache.size >= 5000) {
    const oldest = usedTotpCache.keys().next().value;
    if (oldest) usedTotpCache.delete(oldest);
  }
  usedTotpCache.set(slotKey, now + TOTP_REPLAY_TTL_MS);
  return true;
}

/** Verifies a 6-digit TOTP code (with replay guard) or single-use backup code. */
export async function verifyTwoFactorCodeOrBackup(userId: string, codeOrBackup: string): Promise<boolean> {
  const record = await prisma.userTwoFactorAuth.findUnique({ where: { userId } });
  if (!record || !record.isEnabled) return false;

  const clean = codeOrBackup.trim();
  const secret = decryptSecret(record.secretEncrypted);
  const result = verifySync({ token: clean, secret });
  if (result.valid) {
    return claimTotpReplaySlot(userId, clean);
  }

  try {
    const normalizedInput = clean.toUpperCase();
    const compactInput = normalizedInput.replace(/[^A-Z0-9]/g, "");
    const formattedHyphen =
      compactInput.length === 8 ? `${compactInput.slice(0, 4)}-${compactInput.slice(4)}` : normalizedInput;
    const candidateHashes = new Set([
      crypto.createHash("sha256").update(normalizedInput).digest("hex"),
      crypto.createHash("sha256").update(formattedHyphen).digest("hex"),
    ]);

    return await prisma.$transaction(async (tx) => {
      const freshRecord = await tx.userTwoFactorAuth.findUnique({ where: { userId } });
      if (!freshRecord || !freshRecord.isEnabled) return false;
      const rawCodes = decryptSecret(freshRecord.backupCodesEncrypted);
      const codesList: Array<{ code?: string; codeHash?: string; used: boolean; usedAt?: string }> =
        JSON.parse(rawCodes);
      const matchedIndex = codesList.findIndex(
        (item) =>
          !item.used &&
          ((typeof item.codeHash === "string" && candidateHashes.has(item.codeHash)) ||
            (typeof item.code === "string" &&
              (item.code.toUpperCase() === normalizedInput ||
                item.code.toUpperCase() === formattedHyphen)))
      );
      if (matchedIndex === -1) return false;

      codesList[matchedIndex].used = true;
      codesList[matchedIndex].usedAt = new Date().toISOString();
      const cas = await tx.userTwoFactorAuth.updateMany({
        where: { userId, backupCodesEncrypted: freshRecord.backupCodesEncrypted },
        data: { backupCodesEncrypted: encryptSecret(JSON.stringify(codesList)) },
      });
      return cas.count === 1;
    });
  } catch {
    return false;
  }
}
