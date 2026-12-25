import { prisma } from "@/shared/db";
import { decryptSecret } from "@/shared/lib/crypto";
import type { RuntimeOAuthProviderConfig } from "../types/platform.types";
import {
  OAUTH_PROVIDER_META,
  SUPPORTED_OAUTH_PROVIDERS,
  buildAppleClientSecret,
  getEnvCredentials,
  isValidOAuthProvider,
  parseOAuthExtraConfig,
} from "./oauth-provider-meta";

export {
  OAUTH_PROVIDER_META,
  SUPPORTED_OAUTH_PROVIDERS,
  buildAppleClientSecret,
  getEnvCredentials,
  isValidOAuthProvider,
  parseOAuthExtraConfig,
};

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
