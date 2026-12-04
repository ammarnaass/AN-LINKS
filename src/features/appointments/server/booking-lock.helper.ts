import crypto from "crypto";
import { isValidSafeHttpsUrl } from "../validators/appointments.validator";

export function hashManageToken(rawToken: string): string {
  return crypto.createHash("sha256").update(rawToken.trim()).digest("hex");
}

export function createManageTokenPair() {
  const rawToken = crypto.randomBytes(24).toString("hex");
  const tokenHash = hashManageToken(rawToken);
  return { rawToken, tokenHash };
}

export function verifyManageToken(rawToken: string, storedHash?: string | null): boolean {
  if (!rawToken || !storedHash) return false;
  const candidate = hashManageToken(rawToken);
  const a = Buffer.from(candidate, "hex");
  const b = Buffer.from(storedHash, "hex");
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export function generateMeetingUrl(
  customUrl?: string | null,
  meetingType = "ONLINE"
): string | null {
  if (meetingType === "PHONE" || meetingType === "IN_PERSON") return null;
  if (isValidSafeHttpsUrl(customUrl)) return customUrl!.trim();
  const token = crypto.randomBytes(8).toString("hex");
  return `https://meet.jit.si/ANLinks-${token}`;
}

export async function acquireCreatorBookingLock(
  tx: { $executeRawUnsafe?: (query: string, ...values: unknown[]) => Promise<unknown> },
  creatorId: string
) {
  if (typeof tx?.$executeRawUnsafe === "function") {
    await tx.$executeRawUnsafe(
      "SELECT pg_advisory_xact_lock(1001, hashtext($1))",
      creatorId
    );
  }
}
