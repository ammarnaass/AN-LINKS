import GoogleProvider from "next-auth/providers/google";
import FacebookProvider from "next-auth/providers/facebook";
import AppleProvider from "next-auth/providers/apple";
import type { NextAuthOptions } from "next-auth";
import { getActiveRuntimeOAuthConfigs } from "@/features/admin/services/oauth-settings.service";
import { buildAppleClientSecret } from "@/features/admin/services/oauth-provider-meta";
import { isSecureCookieEnvironment } from "./auth-constants";

function buildAppleSameSiteNoneCookie(
  existing: NonNullable<NextAuthOptions["cookies"]>["pkceCodeVerifier"] | undefined,
  baseName: string,
  secureCookies: boolean
) {
  const cookiePrefix = secureCookies ? "__Secure-" : "";
  const defaultName = `${cookiePrefix}${baseName}`;
  const existingName = existing?.name;
  const isDefaultVariant =
    !existingName || existingName === baseName || existingName === `__Secure-${baseName}`;
  const name = isDefaultVariant ? defaultName : existingName;
  return {
    name,
    options: {
      httpOnly: true,
      path: "/",
      ...existing?.options,
      sameSite: "none" as const,
      secure: name.startsWith("__Secure-") ? true : secureCookies,
    },
  };
}

export function createDynamicAuthOptions(baseOptions: NextAuthOptions) {
  return async function buildDynamicAuthOptions(): Promise<NextAuthOptions> {
    const runtimeConfigs = await getActiveRuntimeOAuthConfigs();
    const credentialsProvider =
      baseOptions.providers.find((provider) => {
        const meta = provider as { id?: string; name?: string };
        return meta.id === "credentials" || meta.name === "credentials";
      }) ?? baseOptions.providers[baseOptions.providers.length - 1];

    type DynamicProvider = NextAuthOptions["providers"][number];
    const dynamicOAuthProviders: DynamicProvider[] = runtimeConfigs.flatMap((cfg): DynamicProvider[] => {
      if (cfg.provider === "facebook") {
        return [
          FacebookProvider({
            clientId: cfg.clientId,
            clientSecret: cfg.clientSecret,
          }),
        ];
      }
      if (cfg.provider === "apple") {
        const appleSecret = buildAppleClientSecret(cfg.clientId, cfg.clientSecret, cfg.extraConfig);
        if (!appleSecret) return [];
        return [
          AppleProvider({
            clientId: cfg.clientId,
            clientSecret: appleSecret,
            checks: ["pkce" as const, "state" as const],
          }),
        ];
      }
      return [
        GoogleProvider({
          clientId: cfg.clientId,
          clientSecret: cfg.clientSecret,
        }),
      ];
    });

    const hasApple = dynamicOAuthProviders.some((p) => (p as { id?: string }).id === "apple");
    const secureCookies = isSecureCookieEnvironment();
    const cookies = hasApple
      ? {
          ...baseOptions.cookies,
          pkceCodeVerifier: buildAppleSameSiteNoneCookie(
            baseOptions.cookies?.pkceCodeVerifier,
            "next-auth.pkce.code_verifier",
            secureCookies
          ),
          state: buildAppleSameSiteNoneCookie(
            baseOptions.cookies?.state,
            "next-auth.state",
            secureCookies
          ),
        }
      : baseOptions.cookies;

    return {
      ...baseOptions,
      ...(cookies ? { cookies } : {}),
      providers: [
        ...dynamicOAuthProviders,
        ...(credentialsProvider ? [credentialsProvider] : []),
      ],
    };
  };
}
