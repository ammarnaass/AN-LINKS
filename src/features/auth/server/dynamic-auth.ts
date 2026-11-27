import GoogleProvider from "next-auth/providers/google";
import FacebookProvider from "next-auth/providers/facebook";
import AppleProvider from "next-auth/providers/apple";
import type { NextAuthOptions } from "next-auth";
import { getActiveRuntimeOAuthConfigs } from "@/features/admin/services/oauth-settings.service";

export function createDynamicAuthOptions(baseOptions: NextAuthOptions) {
  return async function buildDynamicAuthOptions(): Promise<NextAuthOptions> {
    const runtimeConfigs = await getActiveRuntimeOAuthConfigs();
    const credentialsProvider = baseOptions.providers[baseOptions.providers.length - 1];

    const dynamicOAuthProviders = runtimeConfigs.map((cfg) => {
      if (cfg.provider === "facebook") {
        return FacebookProvider({ clientId: cfg.clientId, clientSecret: cfg.clientSecret });
      }
      if (cfg.provider === "apple") {
        return AppleProvider({ clientId: cfg.clientId, clientSecret: cfg.clientSecret });
      }
      return GoogleProvider({ clientId: cfg.clientId, clientSecret: cfg.clientSecret });
    });

    return {
      ...baseOptions,
      providers: [...dynamicOAuthProviders, credentialsProvider],
    };
  };
}
