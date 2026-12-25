import { decryptSecret } from "@/shared/lib/crypto";
import type { UpdateOAuthProviderInput } from "../types/oauth.types";
import { PROVIDER_META } from "../constants/oauth-provider-meta";
import { parseExtraConfig } from "../utils/oauth-provider.utils";

interface OAuthProviderExistingRow {
  clientSecretEncrypted?: string | null;
  extraConfig?: unknown;
}

interface OAuthEnvCredentials {
  clientId?: string | null;
  clientSecret?: string | null;
}

export function assertOAuthProviderUpdateValid(params: {
  input: UpdateOAuthProviderInput;
  existing: OAuthProviderExistingRow | null;
  envCreds: OAuthEnvCredentials | null;
  nextClientId: string;
  incomingSecret: string;
}): void {
  const { input, existing, envCreds, nextClientId, incomingSecret } = params;
  const meta = PROVIDER_META[input.provider];
  const hasExistingSecret = Boolean(existing?.clientSecretEncrypted || envCreds?.clientSecret);

  if (input.isEnabled && (!nextClientId || (!incomingSecret && !hasExistingSecret))) {
    throw new Error(`يجب إدخال Client ID و Client Secret قبل تفعيل ${meta.displayNameAr}`);
  }

  if (input.isEnabled && input.provider === "apple") {
    const prevExtra = parseExtraConfig(existing?.extraConfig);
    const teamId = input.extraConfig?.teamId !== undefined ? input.extraConfig.teamId.trim() : prevExtra.teamId || "";
    const keyId = input.extraConfig?.keyId !== undefined ? input.extraConfig.keyId.trim() : prevExtra.keyId || "";
    if (!teamId || !keyId) {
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
}

export function buildOAuthExtraPayload(
  input: UpdateOAuthProviderInput,
  existing: OAuthProviderExistingRow | null
) {
  const prevExtra = parseExtraConfig(existing?.extraConfig);
  const nextShowWhenDisabled =
    typeof input.showWhenDisabled === "boolean"
      ? input.showWhenDisabled
      : typeof input.extraConfig?.showWhenDisabled === "boolean"
        ? input.extraConfig.showWhenDisabled
        : prevExtra.showWhenDisabled !== false;

  return {
    teamId: input.extraConfig?.teamId !== undefined ? input.extraConfig.teamId.trim() : prevExtra.teamId || "",
    keyId: input.extraConfig?.keyId !== undefined ? input.extraConfig.keyId.trim() : prevExtra.keyId || "",
    showWhenDisabled: nextShowWhenDisabled,
  };
}
