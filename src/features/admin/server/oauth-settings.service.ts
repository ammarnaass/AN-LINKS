import { prisma } from "@/shared/db";
import { encryptSecret, decryptSecret } from "@/shared/lib/crypto";
import {
  getEnvCredentials,
  buildAppleClientSecret,
  isValidOAuthProvider,
  invalidateOAuthProviderCache,
  getActiveRuntimeOAuthConfigs,
  getRuntimeOAuthVisibilityMap,
} from "@/shared/server";
import {
  AdminOAuthProviderDTO,
  UpdateOAuthProviderInput,
  PublicOAuthProviderStatus,
} from "../types/oauth.types";
import {
  PROVIDER_META,
  SUPPORTED_PROVIDERS,
} from "../constants/oauth-provider-meta";
import {
  maskSecret,
  getCallbackUrl,
  parseExtraConfig,
} from "../utils/oauth-provider.utils";

export {
  isValidOAuthProvider,
  invalidateOAuthProviderCache,
  getActiveRuntimeOAuthConfigs,
};

/**
 * Returns masked OAuth provider settings for the System Admin console.
 * Plaintext secrets are never returned over the API.
 */
export async function getAdminOAuthProviders(): Promise<AdminOAuthProviderDTO[]> {
  const rows = await prisma.oAuthProviderConfig.findMany();
  const rowMap = new Map(rows.map((r) => [r.provider, r]));

  return SUPPORTED_PROVIDERS.map((provider) => {
    const meta = PROVIDER_META[provider];
    const row = rowMap.get(provider);
    const envCreds = getEnvCredentials(provider);
    const extraConfig = parseExtraConfig(row?.extraConfig);

    let secretPreview = "";
    if (row?.clientSecretEncrypted) {
      try {
        secretPreview = maskSecret(decryptSecret(row.clientSecretEncrypted));
      } catch {
        secretPreview = "••••••••••••";
      }
    }

    const hasDbSecret = Boolean(row?.clientSecretEncrypted);
    return {
      provider,
      displayNameAr: row?.displayNameAr || meta.displayNameAr,
      descriptionAr: meta.descriptionAr,
      isEnabled: row ? row.isEnabled : Boolean(envCreds),
      showWhenDisabled: extraConfig.showWhenDisabled !== false,
      clientId: row?.clientId || envCreds?.clientId || "",
      hasSecret: hasDbSecret || Boolean(envCreds),
      secretPreview: hasDbSecret ? secretPreview : envCreds ? maskSecret(envCreds.clientSecret) : "",
      callbackUrl: getCallbackUrl(provider),
      configuredViaEnv: !row && Boolean(envCreds),
      extraConfig,
      updatedAt: row?.updatedAt?.toISOString(),
    };
  });
}

/**
 * Validates and persists OAuth provider credentials & auth screen visibility.
 */
export async function updateOAuthProviderConfig(
  input: UpdateOAuthProviderInput
): Promise<AdminOAuthProviderDTO[]> {
  if (!isValidOAuthProvider(input.provider)) {
    throw new Error("مزود المصادقة غير مدعوم");
  }

  const meta = PROVIDER_META[input.provider];
  const existing = await prisma.oAuthProviderConfig.findUnique({
    where: { provider: input.provider },
  });
  const envCreds = getEnvCredentials(input.provider);

  const nextClientId = (input.clientId ?? existing?.clientId ?? envCreds?.clientId ?? "").trim();
  const incomingSecret = input.clientSecret?.trim() || "";
  const hasExistingSecret = Boolean(existing?.clientSecretEncrypted || envCreds?.clientSecret);

  if (input.isEnabled && (!nextClientId || (!incomingSecret && !hasExistingSecret))) {
    throw new Error(`يجب إدخال Client ID و Client Secret قبل تفعيل ${meta.displayNameAr}`);
  }

  let nextEncryptedSecret = existing?.clientSecretEncrypted || null;
  if (incomingSecret) {
    nextEncryptedSecret = encryptSecret(incomingSecret);
  } else if (!nextEncryptedSecret && input.isEnabled && envCreds?.clientSecret) {
    nextEncryptedSecret = encryptSecret(envCreds.clientSecret);
  }

  const prevExtra = parseExtraConfig(existing?.extraConfig);
  const nextShowWhenDisabled =
    typeof input.showWhenDisabled === "boolean"
      ? input.showWhenDisabled
      : typeof input.extraConfig?.showWhenDisabled === "boolean"
        ? input.extraConfig.showWhenDisabled
        : prevExtra.showWhenDisabled !== false;

  const extraPayload = {
    teamId: input.extraConfig?.teamId !== undefined ? input.extraConfig.teamId.trim() : prevExtra.teamId || "",
    keyId: input.extraConfig?.keyId !== undefined ? input.extraConfig.keyId.trim() : prevExtra.keyId || "",
    showWhenDisabled: nextShowWhenDisabled,
  };

  if (input.isEnabled && input.provider === "apple") {
    if (!extraPayload.teamId || !extraPayload.keyId) {
      throw new Error("يجب إدخال Team ID و Key ID قبل تفعيل تسجيل الدخول عبر أبل (Apple)");
    }
    let effectiveRaw = incomingSecret;
    if (!effectiveRaw && existing?.clientSecretEncrypted) {
      try {
        effectiveRaw = decryptSecret(existing.clientSecretEncrypted);
      } catch {
        effectiveRaw = "";
      }
    }
    if (!effectiveRaw && envCreds?.clientSecret) effectiveRaw = envCreds.clientSecret;
    const normalizedSecret = effectiveRaw.replace(/\\n/g, "\n").trim();
    const isPreSignedJwt = !normalizedSecret.includes("BEGIN ") && normalizedSecret.split(".").length === 3;
    if (!isPreSignedJwt && !normalizedSecret.includes("BEGIN PRIVATE KEY")) {
      throw new Error("مفتاح Apple (.p8) غير صالح: يجب أن يكون بصيغة PKCS#8 (BEGIN PRIVATE KEY)");
    }
  }

  await prisma.oAuthProviderConfig.upsert({
    where: { provider: input.provider },
    create: {
      provider: input.provider,
      displayNameAr: meta.displayNameAr,
      isEnabled: Boolean(input.isEnabled),
      clientId: nextClientId || null,
      clientSecretEncrypted: nextEncryptedSecret,
      extraConfig: extraPayload,
    },
    update: {
      isEnabled: Boolean(input.isEnabled),
      clientId: nextClientId || null,
      clientSecretEncrypted: nextEncryptedSecret,
      extraConfig: extraPayload,
    },
  });

  invalidateOAuthProviderCache();
  return getAdminOAuthProviders();
}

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
