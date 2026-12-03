import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import crypto from "crypto";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import CredentialsProvider from "next-auth/providers/credentials";

const {
  mockUserFindUnique,
  mockAuditFindMany,
  mockAuditCreate,
  mockOAuthFindMany,
  mockOAuthFindUnique,
  mockOAuthUpsert,
  mockGetPlatformSettingsAsync,
} = vi.hoisted(() => ({
  mockUserFindUnique: vi.fn(),
  mockAuditFindMany: vi.fn(),
  mockAuditCreate: vi.fn(),
  mockOAuthFindMany: vi.fn(),
  mockOAuthFindUnique: vi.fn(),
  mockOAuthUpsert: vi.fn(),
  mockGetPlatformSettingsAsync: vi.fn(),
}));

vi.mock("@/shared/db", () => ({
  prisma: {
    user: { findUnique: mockUserFindUnique },
    securityAuditLog: { findMany: mockAuditFindMany, create: mockAuditCreate },
    oAuthProviderConfig: { findMany: mockOAuthFindMany, findUnique: mockOAuthFindUnique, upsert: mockOAuthUpsert },
  },
}));
vi.mock("@/features/affiliate/server/affiliate.service", () => ({ recordReferralAttribution: vi.fn() }));
vi.mock("next-auth/react", () => ({ getProviders: vi.fn().mockResolvedValue({}), signIn: vi.fn() }));

import { authOptions } from "@/features/auth/server/auth.options";
import { createDynamicAuthOptions } from "@/features/auth/server/dynamic-auth";
import {
  getPublicOAuthStatuses,
  invalidateOAuthProviderCache,
  updateOAuthProviderConfig,
} from "@/features/admin/services/oauth-settings.service";
import * as oauthSettings from "@/features/admin/services/oauth-settings.service";
import * as adminServiceModule from "@/features/admin/services/admin.service";
import { encryptSecret } from "@/shared/lib/crypto";
import { SocialOAuthButtons } from "@/features/auth/components/GoogleAuthButton";

describe("Task 5: Facebook/Apple OAuth Edge Cases & Error Routing", () => {
  const TEST_ENC_KEY = "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef";
  const prevEncKey = process.env.PAYMENT_ENCRYPTION_KEY;
  const prevNextAuthUrl = process.env.NEXTAUTH_URL;
  const prevVercel = process.env.VERCEL;
  const prevForceSecure = process.env.FORCE_SECURE_COOKIES;

  beforeEach(() => {
    vi.clearAllMocks();
    process.env.PAYMENT_ENCRYPTION_KEY = TEST_ENC_KEY;
    invalidateOAuthProviderCache();
    vi.spyOn(adminServiceModule, "getPlatformSettingsAsync").mockImplementation(mockGetPlatformSettingsAsync);
    mockGetPlatformSettingsAsync.mockResolvedValue({ allowRegistration: true });
    mockAuditCreate.mockResolvedValue({});
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    if (prevEncKey === undefined) delete process.env.PAYMENT_ENCRYPTION_KEY;
    else process.env.PAYMENT_ENCRYPTION_KEY = prevEncKey;
    if (prevNextAuthUrl === undefined) delete process.env.NEXTAUTH_URL;
    else process.env.NEXTAUTH_URL = prevNextAuthUrl;
    if (prevVercel === undefined) delete process.env.VERCEL;
    else process.env.VERCEL = prevVercel;
    if (prevForceSecure === undefined) delete process.env.FORCE_SECURE_COOKIES;
    else process.env.FORCE_SECURE_COOKIES = prevForceSecure;
  });

  it("routes unlinked OAuth rejections to /login?error=OAuthAccountNotLinked and returns false for suspended or missing email", async () => {
    const signIn = authOptions.callbacks!.signIn!;

    // Google verified OAuth hitting unverified local password account
    mockUserFindUnique.mockResolvedValueOnce({
      id: "u_local_1", email: "local@example.com", username: "localuser",
      role: "USER", emailVerified: null, isSuspended: false, profile: null,
    });
    mockAuditFindMany.mockResolvedValueOnce([]);
    const googleRes = await signIn({
      user: { id: "g1", email: "local@example.com", name: "Local" } as never,
      account: { provider: "google", type: "oauth", providerAccountId: "g_sub_1" },
      profile: { email_verified: true } as never,
    });
    expect(googleRes).toBe("/login?error=OAuthAccountNotLinked");

    // Facebook omitting email_verified hitting existing verified local account
    mockUserFindUnique.mockResolvedValueOnce({
      id: "u_local_2", email: "fbvictim@example.com", username: "fbvictim",
      role: "USER", emailVerified: new Date(), isSuspended: false, profile: null,
    });
    mockAuditFindMany.mockResolvedValueOnce([]);
    const fbRes = await signIn({
      user: { id: "fb1", email: "fbvictim@example.com", name: "FB" } as never,
      account: { provider: "facebook", type: "oauth", providerAccountId: "fb_acct_9" },
      profile: {} as never,
    });
    expect(fbRes).toBe("/login?error=OAuthAccountNotLinked");

    // Suspended user still returns false (AccessDenied)
    mockUserFindUnique.mockResolvedValueOnce({
      id: "u_susp", email: "susp@example.com", username: "susp",
      role: "USER", emailVerified: new Date(), isSuspended: true, profile: null,
    });
    const suspRes = await signIn({
      user: { id: "g2", email: "susp@example.com", name: "Susp" } as never,
      account: { provider: "google", type: "oauth", providerAccountId: "g_sub_2" },
      profile: { email_verified: true } as never,
    });
    expect(suspRes).toBe(false);

    // Missing email returns false
    const noEmailRes = await signIn({
      user: { id: "g3", email: null, name: "NoEmail" } as never,
      account: { provider: "google", type: "oauth", providerAccountId: "g_sub_3" },
      profile: { email_verified: true } as never,
    });
    expect(noEmailRes).toBe(false);

    // Bound returning Facebook user succeeds
    mockUserFindUnique.mockResolvedValueOnce({
      id: "u_fb_bound", email: "boundfb@example.com", username: "boundfb",
      role: "USER", emailVerified: null, isSuspended: false, profile: null,
    });
    mockAuditFindMany.mockResolvedValueOnce([
      { details: { provider: "facebook", providerAccountId: "fb_bound_1", email: "boundfb@example.com" } },
    ]);
    const boundRes = await signIn({
      user: { id: "fb_bound_1", email: "boundfb@example.com", name: "Bound" } as never,
      account: { provider: "facebook", type: "oauth", providerAccountId: "fb_bound_1" },
      profile: {} as never,
    });
    expect(boundRes).toBe(true);
  });

  it("constructs Apple SameSite=None PKCE/state cookies dynamically even when baseOptions.cookies is unset", async () => {
    const { privateKey } = crypto.generateKeyPairSync("ec", { namedCurve: "prime256v1" });
    const pem = privateKey.export({ type: "pkcs8", format: "pem" }).toString();

    vi.spyOn(oauthSettings, "getActiveRuntimeOAuthConfigs").mockResolvedValue([
      {
        provider: "apple",
        clientId: "dev.anlinks.app",
        clientSecret: pem,
        extraConfig: { teamId: "TEAM123", keyId: "KEY456" },
      },
    ]);

    process.env.NEXTAUTH_URL = "https://anlinks.dev";
    const builder = createDynamicAuthOptions({
      providers: [CredentialsProvider({ credentials: {}, async authorize() { return null; } })],
    });
    const httpsOpts = await builder();
    expect(httpsOpts.cookies?.pkceCodeVerifier?.name).toBe("__Secure-next-auth.pkce.code_verifier");
    expect(httpsOpts.cookies?.pkceCodeVerifier?.options?.sameSite).toBe("none");
    expect(httpsOpts.cookies?.pkceCodeVerifier?.options?.secure).toBe(true);
    expect(httpsOpts.cookies?.state?.name).toBe("__Secure-next-auth.state");
    expect(httpsOpts.cookies?.state?.options?.sameSite).toBe("none");
    expect(httpsOpts.cookies?.state?.options?.secure).toBe(true);

    delete process.env.NEXTAUTH_URL;
    delete process.env.VERCEL;
    delete process.env.FORCE_SECURE_COOKIES;
    const httpOpts = await builder();
    expect(httpOpts.cookies?.pkceCodeVerifier?.name).toBe("next-auth.pkce.code_verifier");
    expect(httpOpts.cookies?.pkceCodeVerifier?.options?.sameSite).toBe("none");
    expect(httpOpts.cookies?.pkceCodeVerifier?.options?.secure).toBe(false);
    expect(httpOpts.cookies?.state?.name).toBe("next-auth.state");
    expect(httpOpts.cookies?.state?.options?.sameSite).toBe("none");
  });

  it("enforces BEGIN PRIVATE KEY + teamId/keyId for Apple in updateOAuthProviderConfig and filters invalid Apple + preserves visibility cache in getPublicOAuthStatuses", async () => {
    mockOAuthFindUnique.mockResolvedValue(null);

    await expect(
      updateOAuthProviderConfig({
        provider: "apple", isEnabled: true, clientId: "dev.anlinks.app",
        clientSecret: "-----BEGIN EC PRIVATE KEY-----\nABC\n-----END EC PRIVATE KEY-----",
        extraConfig: { teamId: "TEAM1", keyId: "KEY1" },
      })
    ).rejects.toThrow();

    await expect(
      updateOAuthProviderConfig({
        provider: "apple", isEnabled: true, clientId: "dev.anlinks.app",
        clientSecret: "-----BEGIN PRIVATE KEY-----\nABC\n-----END PRIVATE KEY-----",
        extraConfig: { teamId: "TEAM1", keyId: "" },
      })
    ).rejects.toThrow(/Team ID|Key ID/);

    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-06-01T00:00:00Z"));
    mockOAuthFindMany.mockResolvedValueOnce([
      { provider: "google", isEnabled: true, clientId: "g-id", clientSecretEncrypted: encryptSecret("g-sec"), extraConfig: { showWhenDisabled: true } },
      { provider: "facebook", isEnabled: false, clientId: null, clientSecretEncrypted: null, extraConfig: { showWhenDisabled: false } },
      {
        provider: "apple", isEnabled: true, clientId: "dev.anlinks.app",
        clientSecretEncrypted: encryptSecret("-----BEGIN PRIVATE KEY-----\nBROKEN\n-----END PRIVATE KEY-----"),
        extraConfig: { teamId: "T1", keyId: "K1", showWhenDisabled: false },
      },
    ]);

    const first = await getPublicOAuthStatuses();
    expect(first.find((p) => p.provider === "google")?.isEnabled).toBe(true);
    expect(first.find((p) => p.provider === "apple")?.isEnabled).toBe(false);
    expect(first.find((p) => p.provider === "facebook")?.showWhenDisabled).toBe(false);

    // Expire TTL, then simulate transient DB failure: lastGoodRuntimeCache.visibility must be preserved
    vi.advanceTimersByTime(31_000);
    mockOAuthFindMany.mockRejectedValueOnce(new Error("DB timeout"));
    const fallback = await getPublicOAuthStatuses();
    expect(fallback.find((p) => p.provider === "google")?.isEnabled).toBe(true);
    expect(fallback.find((p) => p.provider === "facebook")?.showWhenDisabled).toBe(false);
    expect(fallback.find((p) => p.provider === "apple")?.showWhenDisabled).toBe(false);
  });

  it("hides disabled OAuth buttons by default and avoids misleading disabled buttons when none are enabled", () => {
    const defaultHtml = renderToStaticMarkup(React.createElement(SocialOAuthButtons, { mode: "login" }));
    expect(defaultHtml).toBe("");

    const allDisabledVisibleHtml = renderToStaticMarkup(
      React.createElement(SocialOAuthButtons, {
        mode: "login",
        initialStatuses: [
          { provider: "google", label: "Google", isEnabled: false, showWhenDisabled: true },
          { provider: "facebook", label: "Facebook", isEnabled: false, showWhenDisabled: true },
          { provider: "apple", label: "Apple", isEnabled: false, showWhenDisabled: true },
        ],
      })
    );
    expect(allDisabledVisibleHtml).not.toContain("<button");
  });
});
