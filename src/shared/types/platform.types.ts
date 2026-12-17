export interface AdminPlatformSettings {
  siteName: string;
  supportEmail: string;
  canonicalDomain: string;
  maintenanceMode: boolean;
  maintenanceMessage: string;
  allowRegistration: boolean;
  autoDetectVisitorCurrency?: boolean;
  rateLimitMaxAttempts: number;
  linkSentinelActive: boolean;
}

export type OAuthProviderKey = "google" | "facebook" | "apple";

export interface OAuthExtraConfig {
  teamId?: string;
  keyId?: string;
  showWhenDisabled?: boolean;
}

export interface RuntimeOAuthProviderConfig {
  provider: OAuthProviderKey;
  clientId: string;
  clientSecret: string;
  extraConfig?: OAuthExtraConfig;
}
