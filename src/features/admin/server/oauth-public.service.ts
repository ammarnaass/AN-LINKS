import { prisma } from "@/shared/db";
import {
  buildAppleClientSecret,
  getActiveRuntimeOAuthConfigs,
  getRuntimeOAuthVisibilityMap,
} from "@/shared/server";
import type { PublicOAuthProviderStatus } from "../types/oauth.types";
import { PROVIDER_META, SUPPORTED_PROVIDERS } from "../constants/oauth-provider-meta";

/**
 * Returns public-safe activation & visibility flags for Google, Facebook, and Apple
 * without exposing any credentials or secrets.
 */
export async function getPublicOAuthStatuses(): Promise<PublicOAuthProviderStatus[]> {
  const active = await getActiveRuntimeOAuthConfigs();
  const activeSet = new Set(
    active
      .filter(
        (cfg) =>
          cfg.provider !== "apple" ||
          Boolean(buildAppleClientSecret(cfg.clientId, cfg.clientSecret, cfg.extraConfig))
      )
      .map((a) => a.provider)
  );
  const visibilityMap = getRuntimeOAuthVisibilityMap();

  return SUPPORTED_PROVIDERS.map((provider) => ({
    provider,
    label: PROVIDER_META[provider].label,
    isEnabled: activeSet.has(provider),
    showWhenDisabled: visibilityMap.get(provider) ?? true,
  }));
}

/** Persist non-blocking security audit trail entry after admin updates an OAuth provider. */
export async function recordAdminOAuthUpdateAuditLog(params: {
  adminUserId: string;
  provider: string;
  isEnabled: boolean;
}) {
  await prisma.securityAuditLog
    .create({
      data: {
        userId: params.adminUserId,
        eventType: "ADMIN_OAUTH_PROVIDER_UPDATE",
        details: { provider: params.provider, isEnabled: params.isEnabled },
      },
    })
    .catch(() => {});
}
