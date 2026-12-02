import crypto from "crypto";
import { resolveAuthSecret } from "./auth-secret";
import { OAUTH_2FA_COOKIE } from "./auth-constants";

export { OAUTH_2FA_COOKIE };

export function signOAuth2faProof(userId: string, sessionToken: string): string {
  const secret = resolveAuthSecret();
  if (!secret) return "";
  const mac = crypto.createHmac("sha256", secret).update(`oauth2fa:${userId}:${sessionToken}`).digest("hex");
  return `${userId}:${mac}`;
}

export function verifyOAuth2faProof(
  cookieVal: string | undefined,
  userId: string,
  sessionToken: string
): boolean {
  if (!cookieVal || !userId || !sessionToken) return false;
  const expected = signOAuth2faProof(userId, sessionToken);
  if (!expected) return false;
  const bufA = Buffer.from(cookieVal);
  const bufB = Buffer.from(expected);
  return bufA.length === bufB.length && crypto.timingSafeEqual(bufA, bufB);
}
