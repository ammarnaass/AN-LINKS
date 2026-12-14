import type {
  OAuthProviderKey,
  OAuthExtraConfig,
  RuntimeOAuthProviderConfig,
} from "@/shared/types/platform.types";

export type {
  OAuthProviderKey,
  OAuthExtraConfig,
  RuntimeOAuthProviderConfig,
};

export interface AdminOAuthProviderDTO {
  provider: OAuthProviderKey;
  displayNameAr: string;
  descriptionAr: string;
  isEnabled: boolean;
  showWhenDisabled: boolean;
  clientId: string;
  hasSecret: boolean;
  secretPreview: string;
  callbackUrl: string;
  configuredViaEnv: boolean;
  extraConfig: OAuthExtraConfig;
  updatedAt?: string;
}

export interface UpdateOAuthProviderInput {
  provider: OAuthProviderKey;
  isEnabled: boolean;
  showWhenDisabled?: boolean;
  clientId?: string;
  clientSecret?: string;
  extraConfig?: OAuthExtraConfig;
}

export interface PublicOAuthProviderStatus {
  provider: OAuthProviderKey;
  label: string;
  isEnabled: boolean;
  showWhenDisabled: boolean;
}

export interface ProviderFormState {
  isEnabled: boolean;
  showWhenDisabled: boolean;
  clientId: string;
  clientSecret: string;
  teamId: string;
  keyId: string;
}
