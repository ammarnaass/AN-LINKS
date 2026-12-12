import crypto from "node:crypto";
import { PROVIDER_META } from "../constants/oauth-provider-meta";
import type { OAuthExtraConfig, OAuthProviderKey } from "../types/oauth.types";

export function getEnvCredentials(
  provider: OAuthProviderKey
): { clientId: string; clientSecret: string; extraConfig?: OAuthExtraConfig } | null {
  const meta = PROVIDER_META[provider];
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
