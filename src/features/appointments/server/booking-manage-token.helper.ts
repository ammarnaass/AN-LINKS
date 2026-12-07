import crypto from "node:crypto";
import { resolveMediaEntitlementSecret } from "@/features/bio/services/gated-media.service";

export function hashBookingManageToken(rawToken: string): string {
  return crypto.createHash("sha256").update(rawToken.trim()).digest("hex");
}

export function deriveBookingManageToken(bookingId: string, clientEmail: string): string {
  const secret = resolveMediaEntitlementSecret();
  return crypto
    .createHmac("sha256", secret)
    .update(`booking-manage:${bookingId}:${clientEmail.toLowerCase().trim()}`)
    .digest("hex");
}

export function verifyBookingOrHashManageToken(
  rawToken: string,
  storedHash: string | null | undefined,
  booking: { id: string; clientEmail: string }
): boolean {
  if (!rawToken) return false;
  if (storedHash) {
    const candidate = hashBookingManageToken(rawToken);
    const a = Buffer.from(candidate, "hex");
    const b = Buffer.from(storedHash, "hex");
    if (a.length === b.length && crypto.timingSafeEqual(a, b)) return true;
  }
  const derived = deriveBookingManageToken(booking.id, booking.clientEmail);
  const c = Buffer.from(rawToken.trim(), "utf8");
  const d = Buffer.from(derived, "utf8");
  return c.length === d.length && crypto.timingSafeEqual(c, d);
}
