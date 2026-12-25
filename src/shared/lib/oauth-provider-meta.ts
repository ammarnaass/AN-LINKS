import crypto from "node:crypto";
import type { OAuthExtraConfig, OAuthProviderKey } from "../types/platform.types";

export const OAUTH_PROVIDER_META: Record<
  OAuthProviderKey,
  {
    label: string;
    displayNameAr: string;
    descriptionAr: string;
    envIdKey: string;
    envSecretKey: string;
  }
> = {
  google: {
    label: "Google",
    displayNameAr: "تسجيل الدخول عبر جوجل (Google)",
    descriptionAr: "ربط حسابات Google Cloud OAuth 2.0 لتسجيل الدخول بنقرة واحدة",
    envIdKey: "GOOGLE_CLIENT_ID",
    envSecretKey: "GOOGLE_CLIENT_SECRET",
  },
  facebook: {
    label: "Facebook",
    displayNameAr: "تسجيل الدخول عبر فيسبوك (Facebook)",
    descriptionAr: "ربط تطبيق Meta for Developers (Facebook Login) للمصادقة السريعة",
    envIdKey: "FACEBOOK_CLIENT_ID",
    envSecretKey: "FACEBOOK_CLIENT_SECRET",
  },
  apple: {
    label: "Apple",
    displayNameAr: "تسجيل الدخول عبر أبل (Sign in with Apple)",
    descriptionAr: "ربط Apple Developer Services ID ومفاتيح التوقيع الخاصة لأجهزة iOS والويب",
    envIdKey: "APPLE_ID",
    envSecretKey: "APPLE_SECRET",
  },
};

export const SUPPORTED_OAUTH_PROVIDERS: OAuthProviderKey[] = ["google", "facebook", "apple"];

export function isValidOAuthProvider(value: string): value is OAuthProviderKey {
  return SUPPORTED_OAUTH_PROVIDERS.includes(value as OAuthProviderKey);
}

export function parseOAuthExtraConfig(raw: unknown): OAuthExtraConfig {
  if (!raw || typeof raw !== "object") {
    return { teamId: "", keyId: "", showWhenDisabled: true };
  }
  const obj = raw as Record<string, unknown>;
  return {
    teamId: typeof obj.teamId === "string" ? obj.teamId : "",
    keyId: typeof obj.keyId === "string" ? obj.keyId : "",
    showWhenDisabled: typeof obj.showWhenDisabled === "boolean" ? obj.showWhenDisabled : true,
  };
}

export function getEnvCredentials(
  provider: OAuthProviderKey
): { clientId: string; clientSecret: string; extraConfig?: OAuthExtraConfig } | null {
  const meta = OAUTH_PROVIDER_META[provider];
  const clientId = process.env[meta.envIdKey]?.trim();
  const clientSecret = process.env[meta.envSecretKey]?.trim();
  if (clientId && clientSecret) {
    if (provider === "apple") {
      const teamId = process.env.APPLE_TEAM_ID?.trim() || "";
      const keyId = process.env.APPLE_KEY_ID?.trim() || "";
      return {
        clientId,
        clientSecret,
        ...(teamId || keyId ? { extraConfig: { teamId, keyId } } : {}),
      };
    }
    return { clientId, clientSecret };
  }
  return null;
}

export function buildAppleClientSecret(
  clientId: string,
  rawSecret: string,
  extraConfig?: { teamId?: string; keyId?: string }
): string | null {
  const teamId = extraConfig?.teamId?.trim();
  const keyId = extraConfig?.keyId?.trim();
  const normalizedSecret = rawSecret.replace(/\\n/g, "\n").trim();
  if (!normalizedSecret) return null;

  if (!normalizedSecret.includes("BEGIN ") && normalizedSecret.split(".").length === 3) {
    return normalizedSecret;
  }

  if (!teamId || !keyId || !normalizedSecret.includes("BEGIN PRIVATE KEY")) {
    console.error("[DynamicAuth] Apple OAuth requires valid PKCS8 .p8 key, Team ID, and Key ID");
    return null;
  }
  try {
    const now = Math.floor(Date.now() / 1000);
    const header = Buffer.from(JSON.stringify({ alg: "ES256", kid: keyId, typ: "JWT" })).toString("base64url");
    const payload = Buffer.from(
      JSON.stringify({
        iss: teamId,
        iat: now,
        exp: now + 180 * 24 * 60 * 60,
        aud: "https://appleid.apple.com",
        sub: clientId,
      })
    ).toString("base64url");
    const signingInput = `${header}.${payload}`;
    const signature = crypto
      .createSign("SHA256")
      .update(signingInput)
      .sign({ key: normalizedSecret, dsaEncoding: "ieee-p1363" })
      .toString("base64url");
    return `${signingInput}.${signature}`;
  } catch (err) {
    console.error("[DynamicAuth] Failed to sign Apple ES256 clientSecret:", err);
    return null;
  }
}
