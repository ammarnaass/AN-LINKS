import crypto from "node:crypto";
import { prisma } from "@/shared/db";
import { decryptSecret } from "@/shared/lib/crypto";
import type {
  OAuthExtraConfig,
  OAuthProviderKey,
  RuntimeOAuthProviderConfig,
} from "../types/platform.types";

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

const RUNTIME_CACHE_TTL_MS = 30_000;
let runtimeCache: {
  data: RuntimeOAuthProviderConfig[];
  visibility: Map<string, boolean>;
  expiresAt: number;
} | null = null;
let lastGoodRuntimeCache: {
  data: RuntimeOAuthProviderConfig[];
  visibility: Map<string, boolean>;
} | null = null;

export function invalidateOAuthProviderCache() {
  runtimeCache = null;
  lastGoodRuntimeCache = null;
}

export function getRuntimeOAuthVisibilityMap(): Map<string, boolean> {
  return runtimeCache?.visibility ?? lastGoodRuntimeCache?.visibility ?? new Map<string, boolean>();
}

/** Resolves active decrypted OAuth provider credentials for NextAuth runtime. */
export async function getActiveRuntimeOAuthConfigs(): Promise<RuntimeOAuthProviderConfig[]> {
  const now = Date.now();
  if (runtimeCache && runtimeCache.expiresAt > now) {
    return runtimeCache.data;
  }
  runtimeCache = null;

  try {
    const rows = await prisma.oAuthProviderConfig.findMany();
    const rowMap = new Map(rows.map((r) => [r.provider, r]));
    const active: RuntimeOAuthProviderConfig[] = [];
    const visibility = new Map<string, boolean>();

    for (const provider of SUPPORTED_OAUTH_PROVIDERS) {
      const row = rowMap.get(provider);
      const envCreds = getEnvCredentials(provider);
      visibility.set(provider, parseOAuthExtraConfig(row?.extraConfig).showWhenDisabled !== false);

      if (row) {
        if (!row.isEnabled || !row.clientId || !row.clientSecretEncrypted) continue;
        try {
          const clientSecret = decryptSecret(row.clientSecretEncrypted);
          active.push({
            provider,
            clientId: row.clientId,
            clientSecret,
            extraConfig: parseOAuthExtraConfig(row.extraConfig),
          });
        } catch (err) {
          console.error(`[OAuthSettings] Failed to decrypt credentials for ${provider}:`, err);
        }
      } else if (envCreds) {
        active.push({
          provider,
          clientId: envCreds.clientId,
          clientSecret: envCreds.clientSecret,
          ...(envCreds.extraConfig ? { extraConfig: envCreds.extraConfig } : {}),
        });
      }
    }

    runtimeCache = { data: active, visibility, expiresAt: now + RUNTIME_CACHE_TTL_MS };
    lastGoodRuntimeCache = { data: active, visibility };
    return active;
  } catch (err) {
    console.error("[OAuthSettings] Failed loading runtime OAuth config:", err);
    if (lastGoodRuntimeCache) {
      return lastGoodRuntimeCache.data;
    }
    return SUPPORTED_OAUTH_PROVIDERS.flatMap((provider) => {
      const envCreds = getEnvCredentials(provider);
      return envCreds ? [{ provider, ...envCreds }] : [];
    });
  }
}
