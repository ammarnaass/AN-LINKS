import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { NextRequest } from "next/server";

const {
  mockPrisma,
  mockGetServerAuthStatus,
  mockGetServerSession,
  mockSearchParams,
  mockUseSession,
  mockSendVerificationEmail,
  mockRecordSession,
  mockMarkUserAuthStateInEdge,
  mockLogSecurityEvent,
  mockRevokeAllOtherSessions,
  mockGetPlatformSettingsAsync,
} = vi.hoisted(() => ({
  mockPrisma: {
    user: {
      findUnique: vi.fn(),
      findFirst: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
    },
    profile: {
      upsert: vi.fn(),
    },
    userSession: {
      findUnique: vi.fn(),
      updateMany: vi.fn(),
    },
    userTwoFactorAuth: {
      findUnique: vi.fn(),
    },
    securityAuditLog: {
      findMany: vi.fn(),
      create: vi.fn(),
    },
    emailVerificationToken: {
      deleteMany: vi.fn(),
      create: vi.fn(),
    },
    creatorPayoutProfile: {
      findUnique: vi.fn(),
      upsert: vi.fn(),
    },
    socialAutoDmRule: {
      findMany: vi.fn(),
      create: vi.fn(),
      deleteMany: vi.fn(),
    },
    financialInvoice: {
      count: vi.fn(),
      update: vi.fn(),
      updateMany: vi.fn(),
    },
    subscriptionPlan: {
      findUnique: vi.fn(),
    },
    userSubscription: {
      upsert: vi.fn(),
      updateMany: vi.fn(),
    },
    promotionCoupon: {
      findUnique: vi.fn(),
      updateMany: vi.fn(),
    },
    $transaction: vi.fn(),
  },
  mockGetServerAuthStatus: vi.fn(),
  mockGetServerSession: vi.fn(),
  mockSearchParams: { value: new URLSearchParams() },
  mockUseSession: vi.fn(),
  mockSendVerificationEmail: vi.fn(),
  mockRecordSession: vi.fn(),
  mockMarkUserAuthStateInEdge: vi.fn(),
  mockLogSecurityEvent: vi.fn(),
  mockRevokeAllOtherSessions: vi.fn(),
  mockGetPlatformSettingsAsync: vi.fn(),
}));

vi.mock("@/shared/db", () => ({ prisma: mockPrisma }));
vi.mock("@/features/auth/server/session-guard", () => ({
  getServerAuthStatus: mockGetServerAuthStatus,
}));
vi.mock("next-auth", () => ({
  getServerSession: mockGetServerSession,
}));
vi.mock("next-auth/react", () => ({
  useSession: () => mockUseSession(),
  signIn: vi.fn(),
  signOut: vi.fn(),
  getProviders: vi.fn().mockResolvedValue({}),
}));
vi.mock("next/navigation", () => ({
  usePathname: () => "/dashboard",
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
  useSearchParams: () => mockSearchParams.value,
}));
vi.mock("@/shared/lib/mailer", () => ({
  sendVerificationEmail: mockSendVerificationEmail,
}));
vi.mock("@/features/auth/server/session.service", () => ({
  recordSession: mockRecordSession,
  revokeAllOtherSessions: mockRevokeAllOtherSessions,
}));
vi.mock("@/features/auth/server/session-revocation.service", () => ({
  markUserAuthStateInEdge: mockMarkUserAuthStateInEdge,
}));
vi.mock("@/features/settings/server/security.service", () => ({
  logSecurityEvent: mockLogSecurityEvent,
}));
vi.mock("@/features/admin/server/admin.service", () => ({
  getPlatformSettingsAsync: mockGetPlatformSettingsAsync,
}));
vi.mock("@/shared/server", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/shared/server")>();
  return {
    ...actual,
    logSecurityEvent: mockLogSecurityEvent,
    markUserAuthStateInEdge: mockMarkUserAuthStateInEdge,
    getPlatformSettingsAsync: mockGetPlatformSettingsAsync,
  };
});
vi.mock("@/features/affiliate/server/affiliate.service", () => ({
  recordReferralAttribution: vi.fn(),
  processSubscriptionCommission: vi.fn(),
  getCreatorAffiliateSummary: vi.fn(),
}));

import { I18nProvider } from "@/shared/i18n";
import { hashPassword } from "@/shared/lib/password";
import { resetRateLimitStore } from "@/shared/lib/rate-limiter";
import { GET as checkUsernameGet } from "@/app/api/auth/check-username/route";
import { PUT as profilePut } from "@/app/api/settings/profile/route";
import { POST as payoutsPost } from "@/app/api/settings/payouts/route";
import { POST as autoDmRulesPost } from "@/app/api/settings/social-autodm/rules/route";
import { DashboardShell } from "@/features/dashboard/components/DashboardShell";
import { RegisterForm } from "@/features/auth/components/RegisterForm";
import { DangerZoneTab } from "@/features/settings/components/DangerZoneTab";
import { SocialAutoDmCard } from "@/features/social-commerce/components/SocialAutoDmCard";
import { createAutoDmRule } from "@/features/social-commerce/server/social-autodm.service";
import { handleOAuthSignIn } from "@/features/auth/server/auth-callbacks.helper";
import {
  processPaymentFailure,
  processPaymentSuccess,
  processSubscriptionCancellation,
} from "@/features/subscriptions/server/webhook-lifecycle.service";

describe("Task 7: Auth Step-Up, Facebook OAuth Linking, Username Check, verifyNotice & Honest UX", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockPrisma.user.findUnique.mockReset();
    resetRateLimitStore();
    mockPrisma.$transaction.mockImplementation(async (cb: (tx: unknown) => Promise<unknown>) =>
      cb(mockPrisma)
    );
    mockSendVerificationEmail.mockResolvedValue({ sent: true });
    mockRecordSession.mockResolvedValue(undefined);
    mockMarkUserAuthStateInEdge.mockResolvedValue(undefined);
    mockLogSecurityEvent.mockResolvedValue(undefined);
    mockRevokeAllOtherSessions.mockResolvedValue(1);
    mockGetPlatformSettingsAsync.mockResolvedValue({ allowRegistration: true });
    mockSearchParams.value = new URLSearchParams();
    mockUseSession.mockReturnValue({
      data: {
        user: {
          id: "u_1",
          username: "sara",
          name: "Sara",
          email: "sara@example.com",
          role: "USER",
        },
      },
      status: "authenticated",
      update: vi.fn(),
    });
  });

  afterEach(() => {
    resetRateLimitStore();
  });

  it("GET /api/auth/check-username rejects reserved/existing usernames, allows fresh valid ones, and rate-limits", async () => {
    const reservedReq = new NextRequest("http://localhost:3000/api/auth/check-username?username=admin", {
      headers: { "x-forwarded-for": "198.51.100.50" },
    });
    const reservedRes = await checkUsernameGet(reservedReq);
    expect(reservedRes.status).toBe(200);
    const reservedJson = await reservedRes.json();
    expect(reservedJson.available).toBe(false);

    mockPrisma.user.findUnique.mockResolvedValueOnce({ id: "u_taken" });
    const takenReq = new NextRequest("http://localhost:3000/api/auth/check-username?username=taken_user", {
      headers: { "x-forwarded-for": "198.51.100.51" },
    });
    const takenJson = await (await checkUsernameGet(takenReq)).json();
    expect(takenJson.available).toBe(false);

    mockPrisma.user.findUnique.mockResolvedValueOnce(null);
    const freshReq = new NextRequest("http://localhost:3000/api/auth/check-username?username=fresh_creator", {
      headers: { "x-forwarded-for": "198.51.100.52" },
    });
    const freshJson = await (await checkUsernameGet(freshReq)).json();
    expect(freshJson.available).toBe(true);

    let hit429 = false;
    for (let i = 0; i < 40; i++) {
      mockPrisma.user.findUnique.mockResolvedValueOnce(null);
      const res = await checkUsernameGet(
        new NextRequest(`http://localhost:3000/api/auth/check-username?username=probe_${i}`, {
          headers: { "x-forwarded-for": "198.51.100.53" },
        })
      );
      if (res.status === 429) {
        hit429 = true;
        break;
      }
    }
    expect(hit429).toBe(true);
  });

  it("PUT /api/settings/profile enforces currentPassword on email change, allows non-email updates & OAuth users, and dispatches verification token", async () => {
    const pwHash = await hashPassword("SecretPass123!");
    mockGetServerAuthStatus.mockResolvedValue({
      isAuthenticated: true,
      isRegistered: true,
      isAdmin: false,
      sessionToken: "sess_1",
      user: { id: "u_cred", username: "sara", email: "old@example.com", role: "USER" },
    });

    // Missing currentPassword when changing email -> 400
    mockPrisma.user.findFirst.mockResolvedValue(null);
    mockPrisma.user.findUnique.mockResolvedValueOnce({
      id: "u_cred",
      email: "old@example.com",
      passwordHash: pwHash,
    });
    const missingPwRes = await profilePut(
      new NextRequest("http://localhost:3000/api/settings/profile", {
        method: "PUT",
        body: JSON.stringify({
          displayName: "Sara",
          username: "sara",
          email: "new@example.com",
        }),
      })
    );
    expect(missingPwRes.status).toBe(400);

    // Wrong currentPassword when changing email -> 403
    mockPrisma.user.findUnique.mockResolvedValueOnce({
      id: "u_cred",
      email: "old@example.com",
      passwordHash: pwHash,
    });
    const wrongPwRes = await profilePut(
      new NextRequest("http://localhost:3000/api/settings/profile", {
        method: "PUT",
        body: JSON.stringify({
          displayName: "Sara",
          username: "sara",
          email: "new@example.com",
          currentPassword: "WrongPassword!",
        }),
      })
    );
    expect(wrongPwRes.status).toBe(403);

    // Valid currentPassword -> resets emailVerified: null, saves, dispatches verification token
    mockPrisma.user.findUnique
      .mockResolvedValueOnce({
        id: "u_cred",
        email: "old@example.com",
        passwordHash: pwHash,
      })
      .mockResolvedValueOnce({
        id: "u_cred",
        isSuspended: false,
        emailVerified: null,
      });
    mockPrisma.user.update.mockResolvedValueOnce({
      email: "new@example.com",
      username: "sara",
    });
    mockPrisma.profile.upsert.mockResolvedValueOnce({
      displayName: "Sara",
      bio: null,
      avatarUrl: null,
      phone: null,
      location: null,
      seoIndexing: true,
      metaPixelId: null,
      tiktokPixelId: null,
      googleAnalyticsId: null,
      snapchatPixelId: null,
    });

    const okEmailRes = await profilePut(
      new NextRequest("http://localhost:3000/api/settings/profile", {
        method: "PUT",
        body: JSON.stringify({
          displayName: "Sara",
          username: "sara",
          email: "new@example.com",
          currentPassword: "SecretPass123!",
        }),
      })
    );
    expect(okEmailRes.status).toBe(200);
    expect(mockPrisma.user.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ email: "new@example.com", emailVerified: null }),
      })
    );
    expect(mockPrisma.emailVerificationToken.create).toHaveBeenCalled();
    expect(mockSendVerificationEmail).toHaveBeenCalledWith("new@example.com", expect.any(String), "ar");

    // Profile update WITHOUT changing email succeeds without currentPassword
    mockPrisma.user.findUnique.mockResolvedValueOnce({
      id: "u_cred",
      email: "new@example.com",
      passwordHash: pwHash,
    });
    mockPrisma.user.update.mockResolvedValueOnce({
      email: "new@example.com",
      username: "sara",
    });
    mockPrisma.profile.upsert.mockResolvedValueOnce({
      displayName: "Sara Updated",
      bio: "Bio",
      avatarUrl: null,
      phone: null,
      location: null,
      seoIndexing: true,
      metaPixelId: null,
      tiktokPixelId: null,
      googleAnalyticsId: null,
      snapchatPixelId: null,
    });
    const nonEmailRes = await profilePut(
      new NextRequest("http://localhost:3000/api/settings/profile", {
        method: "PUT",
        body: JSON.stringify({
          displayName: "Sara Updated",
          username: "sara",
          email: "new@example.com",
          bio: "Bio",
        }),
      })
    );
    expect(nonEmailRes.status).toBe(200);
  });

  it("POST /api/settings/payouts enforces currentPassword on IBAN changes for credentials users but allows OAuth-only users", async () => {
    const pwHash = await hashPassword("BankPass123!");
    mockGetServerSession.mockResolvedValue({ user: { id: "u_bank", email: "b@example.com" } });

    // Credentials user changing IBAN without currentPassword -> 400
    mockPrisma.creatorPayoutProfile.findUnique.mockResolvedValueOnce(null);
    mockPrisma.user.findUnique.mockResolvedValueOnce({ id: "u_bank", passwordHash: pwHash });
    const missingPw = await payoutsPost(
      new NextRequest("http://localhost:3000/api/settings/payouts", {
        method: "POST",
        headers: { "x-forwarded-for": "198.51.100.60" },
        body: JSON.stringify({
          action: "update-iban",
          iban: "SA8280000456608010123456",
          beneficiaryName: "فيصل فهد الشمري",
        }),
      })
    );
    expect(missingPw.status).toBe(400);

    // Wrong currentPassword -> 403
    mockPrisma.creatorPayoutProfile.findUnique.mockResolvedValueOnce(null);
    mockPrisma.user.findUnique.mockResolvedValueOnce({ id: "u_bank", passwordHash: pwHash });
    const wrongPw = await payoutsPost(
      new NextRequest("http://localhost:3000/api/settings/payouts", {
        method: "POST",
        headers: { "x-forwarded-for": "198.51.100.61" },
        body: JSON.stringify({
          action: "update-iban",
          iban: "SA8280000456608010123456",
          beneficiaryName: "فيصل فهد الشمري",
          currentPassword: "wrong",
        }),
      })
    );
    expect(wrongPw.status).toBe(403);

    // Valid currentPassword -> 200
    mockPrisma.creatorPayoutProfile.findUnique.mockResolvedValueOnce(null);
    mockPrisma.user.findUnique.mockResolvedValueOnce({ id: "u_bank", passwordHash: pwHash });
    mockPrisma.creatorPayoutProfile.upsert.mockResolvedValueOnce({
      iban: "SA8280000456608010123456",
      beneficiaryName: "فيصل فهد الشمري",
      isVerified: true,
    });
    const okCred = await payoutsPost(
      new NextRequest("http://localhost:3000/api/settings/payouts", {
        method: "POST",
        headers: { "x-forwarded-for": "198.51.100.62" },
        body: JSON.stringify({
          action: "update-iban",
          iban: "SA8280000456608010123456",
          beneficiaryName: "فيصل فهد الشمري",
          currentPassword: "BankPass123!",
        }),
      })
    );
    expect(okCred.status).toBe(200);

    // OAuth-only user (passwordHash: null) -> allowed without currentPassword
    mockPrisma.creatorPayoutProfile.findUnique.mockResolvedValueOnce(null);
    mockPrisma.user.findUnique.mockResolvedValueOnce({ id: "u_oauth", passwordHash: null });
    mockPrisma.creatorPayoutProfile.upsert.mockResolvedValueOnce({
      iban: "SA8280000456608010123456",
      beneficiaryName: "فيصل فهد الشمري",
      isVerified: true,
    });
    const okOAuth = await payoutsPost(
      new NextRequest("http://localhost:3000/api/settings/payouts", {
        method: "POST",
        headers: { "x-forwarded-for": "198.51.100.63" },
        body: JSON.stringify({
          action: "update-iban",
          iban: "SA8280000456608010123456",
          beneficiaryName: "فيصل فهد الشمري",
        }),
      })
    );
    expect(okOAuth.status).toBe(200);
  });

  it("DashboardShell renders email verification reminder and resend button on ?verifyNotice=1 and for unverified users", () => {
    mockSearchParams.value = new URLSearchParams("verifyNotice=1");
    const enHtml = renderToStaticMarkup(
      <I18nProvider initialLocale="en">
        <DashboardShell>
          <div>child</div>
        </DashboardShell>
      </I18nProvider>
    );
    expect(enHtml).toContain("Resend verification link");
    expect(enHtml).toContain("Verify your email");
    expect(enHtml).not.toMatch(/[\u0600-\u06FF]/);

    // Without verifyNotice, explicit unverified session still renders banner
    mockSearchParams.value = new URLSearchParams();
    mockUseSession.mockReturnValue({
      data: {
        user: {
          id: "u_unverified",
          username: "sara",
          name: "Sara",
          email: "sara@example.com",
          role: "USER",
          emailVerified: null,
        },
      },
      status: "authenticated",
      update: vi.fn(),
    });
    const unverifiedHtml = renderToStaticMarkup(
      <I18nProvider initialLocale="en">
        <DashboardShell>
          <div>child</div>
        </DashboardShell>
      </I18nProvider>
    );
    expect(unverifiedHtml).toContain("Resend verification link");

    // RegisterForm renders cleanly in EN without RTL/Arabic leakage
    const regHtml = renderToStaticMarkup(
      <I18nProvider initialLocale="en">
        <RegisterForm />
      </I18nProvider>
    );
    expect(regHtml).not.toContain('dir="rtl"');
    expect(regHtml).not.toMatch(/[\u0600-\u06FF]/);
  });

  it("DangerZoneTab presents honest admin deletion-review copy without false instant self-deletion claims", () => {
    const arHtml = renderToStaticMarkup(
      <I18nProvider initialLocale="ar">
        <DangerZoneTab />
      </I18nProvider>
    );
    expect(arHtml).not.toContain("حذف الحساب نهائياً");
    expect(arHtml).toContain("طلب حذف الحساب");
    expect(arHtml).toContain("مراجعة");

    const enHtml = renderToStaticMarkup(
      <I18nProvider initialLocale="en">
        <DangerZoneTab />
      </I18nProvider>
    );
    expect(enHtml).toContain("Request Account Deletion");
    expect(enHtml).toContain("24 hours");
    expect(enHtml).not.toMatch(/[\u0600-\u06FF]/);
  });

  it("SocialAutoDmCard disables TIKTOK/X, discloses global Instagram token scope, and API/service reject TIKTOK/X rule creation", async () => {
    const enHtml = renderToStaticMarkup(
      <I18nProvider initialLocale="en">
        <SocialAutoDmCard />
      </I18nProvider>
    );
    expect(enHtml).toMatch(/<option[^>]*value="TIKTOK"[^>]*disabled/i);
    expect(enHtml).toMatch(/<option[^>]*value="X"[^>]*disabled/i);
    expect(enHtml).toContain("Instagram");
    expect(enHtml.toLowerCase()).toContain("meta");
    expect(enHtml).not.toMatch(/[\u0600-\u06FF]/);

    await expect(
      createAutoDmRule("u_1", {
        platform: "TIKTOK",
        triggerKeyword: "link",
        replyMessage: "Here: {url}",
      })
    ).rejects.toThrow(/Instagram/i);

    mockGetServerSession.mockResolvedValueOnce({ user: { id: "u_1" } });
    const badRouteRes = await autoDmRulesPost(
      new NextRequest("http://localhost:3000/api/settings/social-autodm/rules", {
        method: "POST",
        body: JSON.stringify({
          platform: "X",
          triggerKeyword: "link",
          replyMessage: "Here: {url}",
        }),
      })
    );
    expect(badRouteRes.status).toBe(400);
  });

  it("Facebook OAuth links safely only when email is verified and routes unverified/unlinked conflicts cleanly", async () => {
    // 1. Facebook with verified claim hitting verified local user -> links safely
    mockPrisma.user.findUnique.mockResolvedValueOnce({
      id: "u_verified",
      email: "verified@example.com",
      username: "verified",
      role: "USER",
      emailVerified: new Date(),
      isSuspended: false,
      profile: { displayName: "Verified", avatarUrl: null },
    });
    mockPrisma.securityAuditLog.findMany.mockResolvedValueOnce([]);
    const linkedRes = await handleOAuthSignIn({
      user: { id: "fb_v", email: "verified@example.com", name: "Verified" } as never,
      account: { provider: "facebook", type: "oauth", providerAccountId: "fb_id_v" },
      profile: { email_verified: true } as never,
    });
    expect(linkedRes).toBe(true);
    expect(mockPrisma.securityAuditLog.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ eventType: "OAUTH_LINK", userId: "u_verified" }),
      })
    );

    // 2. Facebook with verified claim hitting UNVERIFIED local user -> blocked with OAuthAccountNotLinked
    mockPrisma.user.findUnique.mockResolvedValueOnce({
      id: "u_unverified",
      email: "unverified@example.com",
      username: "unverified",
      role: "USER",
      emailVerified: null,
      isSuspended: false,
      profile: null,
    });
    mockPrisma.securityAuditLog.findMany.mockResolvedValueOnce([]);
    const hijackBlocked = await handleOAuthSignIn({
      user: { id: "fb_u", email: "unverified@example.com", name: "Victim" } as never,
      account: { provider: "facebook", type: "oauth", providerAccountId: "fb_id_u" },
      profile: { email_verified: true } as never,
    });
    expect(hijackBlocked).toBe("/login?error=OAuthAccountNotLinked");
  });

  it("webhook-lifecycle enforces coupon maxUsesPerUser and isolates cancellation/past_due from unrelated or LIFETIME subscriptions", async () => {
    // 1. maxUsesPerUser exhausted -> throws and skips usedCount increment & subscription upsert
    mockPrisma.promotionCoupon.findUnique.mockResolvedValueOnce({
      maxUses: 100,
      maxUsesPerUser: 1,
    });
    mockPrisma.financialInvoice.count.mockResolvedValueOnce(1);

    await expect(
      processPaymentSuccess({
        invoiceId: "inv_2",
        userId: "u_coupon",
        planId: "plan_pro",
        billingCycle: "MONTHLY",
        currency: "SAR",
        amountTotal: 25,
        gatewayCode: "stripe",
        now: new Date(),
        periodEnd: new Date(Date.now() + 86_400_000),
        couponCode: "ONCE50",
      })
    ).rejects.toThrow(/COUPON_MAX_USES_PER_USER_EXCEEDED/);
    expect(mockPrisma.userSubscription.upsert).not.toHaveBeenCalled();
    expect(mockPrisma.promotionCoupon.updateMany).not.toHaveBeenCalled();

    // 2. Cross-subscription cancellation does not downgrade role when 0 matching rows updated, and protects LIFETIME
    mockPrisma.userSubscription.updateMany.mockResolvedValueOnce({ count: 0 });
    await processSubscriptionCancellation("u_life", {
      immediate: true,
      gatewayCode: "moyasar",
      gatewaySubscriptionId: "sub_old_moyasar",
      billingCycle: "MONTHLY",
    });
    expect(mockPrisma.userSubscription.updateMany).toHaveBeenCalledWith({
      where: expect.objectContaining({
        userId: "u_life",
        gatewayCode: "moyasar",
        gatewaySubscriptionId: "sub_old_moyasar",
        billingCycle: "MONTHLY",
      }),
      data: { status: "CANCELED", cancelAtPeriodEnd: true },
    });
    expect(mockPrisma.user.update).not.toHaveBeenCalled();

    // 3. Payment failure scopes to gateway/plan and excludes LIFETIME when scope is provided
    mockPrisma.userSubscription.updateMany.mockResolvedValueOnce({ count: 0 });
    await processPaymentFailure("inv_old_fail", "u_life", {
      gatewayCode: "moyasar",
      planId: "plan_creator",
    });
    expect(mockPrisma.userSubscription.updateMany).toHaveBeenCalledWith({
      where: expect.objectContaining({
        userId: "u_life",
        gatewayCode: "moyasar",
        planId: "plan_creator",
        billingCycle: { not: "LIFETIME" },
      }),
      data: { status: "PAST_DUE" },
    });
  });
});
