import { OAuthExtraConfig, OAuthProviderKey } from "../types/oauth.types";
import { SUPPORTED_PROVIDERS } from "../constants/oauth-provider-meta";

export function isValidOAuthProvider(value: string): value is OAuthProviderKey {
  return SUPPORTED_PROVIDERS.includes(value as OAuthProviderKey);
}

export function maskSecret(plainSecret: string): string {
  const trimmed = plainSecret.trim();
  if (!trimmed) return "";
  if (trimmed.length <= 4) return "••••••••";
  return `••••••••••••${trimmed.slice(-4)}`;
}

export function getCallbackUrl(provider: OAuthProviderKey): string {
  const baseUrl = (process.env.NEXTAUTH_URL || "https://anlinks.dev").replace(/\/$/, "");
  return `${baseUrl}/api/auth/callback/${provider}`;
}

export function parseExtraConfig(raw: unknown): OAuthExtraConfig {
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
