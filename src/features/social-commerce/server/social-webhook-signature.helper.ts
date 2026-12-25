import crypto from "node:crypto";
import type { SocialPlatform } from "../types/social-autodm.types";

export const ALLOWED_SOCIAL_WEBHOOK_PLATFORMS = new Set<SocialPlatform>(["INSTAGRAM", "TIKTOK", "X"]);

export function safeTimingEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  return bufA.length === bufB.length && crypto.timingSafeEqual(bufA, bufB);
}

export function normalizeSocialWebhookPlatform(rawPlatform: string): SocialPlatform | null {
  const platform = rawPlatform.toUpperCase() as SocialPlatform;
  return ALLOWED_SOCIAL_WEBHOOK_PLATFORMS.has(platform) ? platform : null;
}

/** Verifies Meta hub signatures or shared-secret headers for social commerce webhooks. */
export function verifySocialWebhookSignature(rawBody: string, headers: Headers): boolean {
  const metaSecret = process.env.META_APP_SECRET?.trim() || "";
  const sharedSecret = process.env.SOCIAL_WEBHOOK_SECRET?.trim() || "";
  const hubSig = headers.get("x-hub-signature-256")?.trim() || "";
  const headerSecret = headers.get("x-webhook-secret")?.trim() || "";

  if (!metaSecret && !sharedSecret) {
    return process.env.NODE_ENV === "test";
  }

  if (metaSecret && hubSig.startsWith("sha256=")) {
    const expected = "sha256=" + crypto.createHmac("sha256", metaSecret).update(rawBody).digest("hex");
    if (safeTimingEqual(hubSig.toLowerCase(), expected.toLowerCase())) {
      return true;
    }
  }

  if (sharedSecret && headerSecret && safeTimingEqual(headerSecret, sharedSecret)) {
    return true;
  }

  return false;
}
