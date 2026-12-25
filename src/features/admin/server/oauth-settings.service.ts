import { prisma } from "@/shared/db";
import { encryptSecret, decryptSecret } from "@/shared/lib/crypto";
import {
  getEnvCredentials,
  isValidOAuthProvider,
  invalidateOAuthProviderCache,
  getActiveRuntimeOAuthConfigs,
} from "@/shared/server";
import {
  AdminOAuthProviderDTO,
  UpdateOAuthProviderInput,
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
import {
  assertOAuthProviderUpdateValid,
  buildOAuthExtraPayload,
} from "./oauth-provider.validation.helper";

export {
  isValidOAuthProvider,
  invalidateOAuthProviderCache,
  getActiveRuntimeOAuthConfigs,
};
export { getPublicOAuthStatuses, recordAdminOAuthUpdateAuditLog } from "./oauth-public.service";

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

  assertOAuthProviderUpdateValid({ input, existing, envCreds, nextClientId, incomingSecret });

  let nextEncryptedSecret = existing?.clientSecretEncrypted || null;
  if (incomingSecret) {
    nextEncryptedSecret = encryptSecret(incomingSecret);
  } else if (!nextEncryptedSecret && input.isEnabled && envCreds?.clientSecret) {
    nextEncryptedSecret = encryptSecret(envCreds.clientSecret);
  }

  const extraPayload = buildOAuthExtraPayload(input, existing);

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
