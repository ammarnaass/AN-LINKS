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
): string {
  const teamId = extraConfig?.teamId?.trim();
  const keyId = extraConfig?.keyId?.trim();
  const normalizedSecret = rawSecret.replace(/\\n/g, "\n").trim();
  if (!teamId || !keyId || !normalizedSecret.includes("BEGIN PRIVATE KEY")) {
    return normalizedSecret;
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
    return normalizedSecret;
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

    const dynamicOAuthProviders = runtimeConfigs.map((cfg) => {
      if (cfg.provider === "facebook") {
        return FacebookProvider({
          clientId: cfg.clientId,
          clientSecret: cfg.clientSecret,
        });
      }
      if (cfg.provider === "apple") {
        return AppleProvider({
          clientId: cfg.clientId,
          clientSecret: buildAppleClientSecret(cfg.clientId, cfg.clientSecret, cfg.extraConfig),
          checks: ["pkce" as const, "state" as const],
        });
      }
      return GoogleProvider({
        clientId: cfg.clientId,
        clientSecret: cfg.clientSecret,
      });
    });

    return {
      ...baseOptions,
      providers: [
        ...dynamicOAuthProviders,
        ...(credentialsProvider ? [credentialsProvider] : []),
      ],
    };
  };
}
