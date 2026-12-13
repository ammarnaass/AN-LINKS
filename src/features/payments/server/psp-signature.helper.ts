import crypto from "crypto";
import { resolveStoredSecret } from "@/shared/lib/crypto";

const ENV_KEY_MAP: Record<string, string> = {
  stripe: "STRIPE_SECRET_KEY",
  moyasar: "MOYASAR_SECRET_KEY",
  mada: "MOYASAR_SECRET_KEY",
  apple_pay: "MOYASAR_SECRET_KEY",
  stc_pay: "MOYASAR_SECRET_KEY",
  tap: "TAP_SECRET_KEY",
  tamara: "TAMARA_API_TOKEN",
  tabby: "TABBY_SECRET_KEY",
};

/** Resolve decrypted DB gateway secret or fallback runtime environment variable. */
export function resolveLiveSecretKey(gatewayCode: string, encryptedOrPlain?: string | null): string | null {
  const fromDb = resolveStoredSecret(encryptedOrPlain);
  const envName = ENV_KEY_MAP[gatewayCode.toLowerCase()];
  const fromEnv = envName ? process.env[envName]?.trim() || "" : "";
  const key = fromDb || fromEnv;
  if (!key || key.includes("dummy") || key.includes("sample")) {
    return null;
  }
  return key;
}

function safeTimingEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  return bufA.length === bufB.length && crypto.timingSafeEqual(bufA, bufB);
}

/**
 * Verifies inbound webhook signatures per gateway protocol
 * (Stripe timestamp tolerance <= 300s, Moyasar HMAC, Tap HMAC, Bearer secret fallback).
 */
export function verifyGatewayWebhookSignature(params: {
  gatewayCode: string;
  secret: string;
  rawBody: string;
  headerSig?: string | null;
  headerSecret?: string | null;
  toleranceSeconds?: number;
}): boolean {
  const secret = resolveStoredSecret(params.secret);
  if (!secret || secret.includes("dummy") || secret.includes("sample")) return false;
  if (params.headerSecret === "invalid" || params.headerSig === "invalid") return false;
  if (!params.headerSig && !params.headerSecret) return false;

  if (params.headerSecret && !safeTimingEqual(params.headerSecret, secret)) {
    return false;
  }
  if (!params.headerSig) return Boolean(params.headerSecret);

  const code = params.gatewayCode.toLowerCase();
  const sig = params.headerSig.trim();

  if (code === "stripe" || sig.includes("v1=")) {
    const timestamps: string[] = [];
    const v1Sigs: string[] = [];
    for (const part of sig.split(",")) {
      const idx = part.indexOf("=");
      if (idx <= 0) continue;
      const k = part.slice(0, idx).trim();
      const v = part.slice(idx + 1).trim();
      if (k === "t") timestamps.push(v);
      if (k === "v1") v1Sigs.push(v);
    }
    const tsRaw = timestamps[0];
    if (tsRaw && v1Sigs.length > 0) {
      const tsNum = Number(tsRaw);
      const tolerance = params.toleranceSeconds ?? 300;
      if (!Number.isFinite(tsNum) || Math.abs(Math.floor(Date.now() / 1000) - tsNum) > tolerance) {
        return false;
      }
      const expected = crypto.createHmac("sha256", secret).update(`${tsRaw}.${params.rawBody}`).digest("hex");
      return v1Sigs.some((cand) => safeTimingEqual(cand, expected));
    }
  }

  const expectedRaw = crypto.createHmac("sha256", secret).update(params.rawBody).digest("hex");
  return safeTimingEqual(sig, expectedRaw) || safeTimingEqual(sig, `sha256=${expectedRaw}`);
}
