import crypto from "crypto";
import GoogleProvider from "next-auth/providers/google";
import FacebookProvider from "next-auth/providers/facebook";
import AppleProvider from "next-auth/providers/apple";
import type { NextAuthOptions } from "next-auth";
import { getActiveRuntimeOAuthConfigs } from "@/features/admin/services/oauth-settings.service";

function buildAppleClientSecret(
  clientId: string,
  rawSecret: string,
  extraConfig?: { teamId?: string; keyId?: string }
): string | null {
  const teamId = extraConfig?.teamId?.trim();
  const keyId = extraConfig?.keyId?.trim();
  const normalizedSecret = rawSecret.replace(/\\n/g, "\n").trim();
  if (!normalizedSecret) return null;

  // Already a pre-signed JWT
  if (!normalizedSecret.includes("BEGIN ") && normalizedSecret.split(".").length === 3) {
    return normalizedSecret;
  }

  if (!teamId || !keyId || !normalizedSecret.includes("BEGIN PRIVATE KEY")) {
    console.error("[DynamicAuth] Apple OAuth requires valid PKCS8 .p8 key, Team ID, and Key ID");
    return null;
  }
  try {
    const now = Math.floor(Date.now() / 1000);
    const header = Buffer.from(JSON.stringify({ alg: "ES256", kid: keyId, typ: "JWT" })).toString("base64url");
    const payload = Buffer.from(
      JSON.stringify({
        iss: teamId,
        iat: now,
        exp: now + 180 * 24 * 60 * 60,
        aud: "https://appleid.apple.com",
        sub: clientId,
      })
    ).toString("base64url");
    const signingInput = `${header}.${payload}`;
    const signature = crypto
      .createSign("SHA256")
      .update(signingInput)
      .sign({ key: normalizedSecret, dsaEncoding: "ieee-p1363" })
      .toString("base64url");
    return `${signingInput}.${signature}`;
  } catch (err) {
    console.error("[DynamicAuth] Failed to sign Apple ES256 clientSecret:", err);
    return null;
  }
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
    const cookies =
      hasApple && baseOptions.cookies?.pkceCodeVerifier && baseOptions.cookies?.state
        ? {
            ...baseOptions.cookies,
            pkceCodeVerifier: {
              ...baseOptions.cookies.pkceCodeVerifier,
              options: {
                ...baseOptions.cookies.pkceCodeVerifier.options,
                sameSite: "none" as const,
              },
            },
            state: {
              ...baseOptions.cookies.state,
              options: {
                ...baseOptions.cookies.state.options,
                sameSite: "none" as const,
              },
            },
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
