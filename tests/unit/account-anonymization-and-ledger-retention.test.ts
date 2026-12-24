import { describe, it, expect, vi, beforeEach } from "vitest";

const { mockPrisma, mockSyncEdge, mockGetServerSession } = vi.hoisted(() => ({
  mockPrisma: {
    user: { findUnique: vi.fn(), update: vi.fn(), delete: vi.fn(), findMany: vi.fn(), count: vi.fn() },
    profile: { deleteMany: vi.fn(), updateMany: vi.fn() },
    link: { deleteMany: vi.fn() },
    socialLink: { deleteMany: vi.fn() },
    userSession: { findUnique: vi.fn(), updateMany: vi.fn(), deleteMany: vi.fn() },
    userSubscription: { updateMany: vi.fn() },
    userTwoFactorAuth: { deleteMany: vi.fn() },
    creatorWebhookEndpoint: { deleteMany: vi.fn() },
    creatorCalendarIntegration: { deleteMany: vi.fn() },
    socialAutoDmRule: { deleteMany: vi.fn() },
    webPushSubscription: { deleteMany: vi.fn() },
    creatorPayoutProfile: { deleteMany: vi.fn() },
    passwordResetToken: { deleteMany: vi.fn() },
    emailVerificationToken: { deleteMany: vi.fn() },
    digitalProduct: { updateMany: vi.fn() },
    consultationService: { updateMany: vi.fn(), findMany: vi.fn() },
    appointmentBooking: { updateMany: vi.fn(), deleteMany: vi.fn() },
    nfcCard: { updateMany: vi.fn() },
    financialAuditLog: { create: vi.fn() },
    financialInvoice: { deleteMany: vi.fn() },
    creatorLedgerEntry: { deleteMany: vi.fn() },
    digitalOrder: { deleteMany: vi.fn() },
    securityAuditLog: { findMany: vi.fn() },
    report: { groupBy: vi.fn() },
    $transaction: vi.fn(),
  },
  mockSyncEdge: vi.fn(),
  mockGetServerSession: vi.fn(),
}));

vi.mock("@/shared/db", () => ({ prisma: mockPrisma }));
vi.mock("@/features/auth/server/session-revocation.service", () => ({
  markUserAuthStateInEdge: mockSyncEdge,
}));
vi.mock("@/shared/server", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/shared/server")>();
  return {
    ...actual,
    markUserAuthStateInEdge: mockSyncEdge,
  };
});
vi.mock("next-auth", () => ({
  getServerSession: mockGetServerSession,
}));
vi.mock("@/features/auth/server/auth.options", () => ({ authOptions: {} }));
vi.mock("@/features/auth/server/session.service", () => ({
  touchSession: vi.fn().mockResolvedValue(undefined),
}));
vi.mock("@/features/auth/server/oauth-2fa.service", () => ({
  OAUTH_2FA_COOKIE: "anlinks_oauth_2fa",
  verifyOAuth2faProof: vi.fn().mockReturnValue(true),
}));

import { executeAccountDeletion, getAdminUsersList } from "@/features/admin/server/admin-users.service";
import { getServerAuthStatus } from "@/features/auth/server/session-guard";
import { getPublicProfileData } from "@/features/bio/server/profile.service";

describe("Plan 6 Task 3: Account Anonymization & Financial/ZATCA Ledger Retention", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockPrisma.$transaction.mockImplementation(async (fn: (tx: unknown) => Promise<void>) => fn(mockPrisma));
    mockSyncEdge.mockResolvedValue(undefined);
  });

  it("anonymizes user PII, revokes access, syncs isDeleted to Edge, and retains all financial tables without user.delete", async () => {
    mockPrisma.user.findUnique.mockResolvedValueOnce({
      id: "user_fin_1",
      email: "creator@example.com",
      username: "creator_fin",
      isDeleted: false,
    });
    mockPrisma.user.update.mockResolvedValueOnce({ id: "user_fin_1" });
    mockPrisma.financialAuditLog.create.mockResolvedValueOnce({ id: "audit_1" });

    const out = await executeAccountDeletion("user_fin_1", "admin_1");

    expect(out.ok).toBe(true);
    expect(mockPrisma.user.delete).not.toHaveBeenCalled();
    expect(mockPrisma.appointmentBooking.deleteMany).not.toHaveBeenCalled();
    expect(mockPrisma.financialInvoice.deleteMany).not.toHaveBeenCalled();
    expect(mockPrisma.creatorLedgerEntry.deleteMany).not.toHaveBeenCalled();
    expect(mockPrisma.digitalOrder.deleteMany).not.toHaveBeenCalled();

    expect(mockPrisma.user.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "user_fin_1" },
        data: expect.objectContaining({
          email: expect.stringMatching(/^deleted_user_fin_1@/),
          username: expect.stringMatching(/^deleted_/),
          passwordHash: null,
          emailVerified: null,
          isSuspended: true,
          isDeleted: true,
          deletedAt: expect.any(Date),
        }),
      })
    );
    expect(mockSyncEdge).toHaveBeenCalledWith(
      "user_fin_1",
      expect.objectContaining({ isDeleted: true, isSuspended: true, minIatMs: expect.any(Number) })
    );
    expect(mockPrisma.userSubscription.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { userId: "user_fin_1", status: { in: ["ACTIVE", "TRIAL", "PAST_DUE"] } },
        data: { status: "CANCELED", cancelAtPeriodEnd: false },
      })
    );
    expect(mockPrisma.nfcCard.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { userId: "user_fin_1" },
        data: expect.objectContaining({ isEnabled: false, vcardEmail: null, vcardPhone: null }),
      })
    );
  });

  it("excludes isDeleted users from getAdminUsersList by default, session-guard, and public bio page", async () => {
    mockPrisma.user.findMany.mockResolvedValueOnce([]);
    mockPrisma.user.count.mockResolvedValueOnce(0);
    await getAdminUsersList({});
    expect(mockPrisma.user.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ isDeleted: false }),
      })
    );

    mockGetServerSession.mockResolvedValueOnce({
      user: { id: "user_fin_1", username: "deleted_user_fin_1", role: "USER", sessionToken: "tok_1" },
    });
    mockPrisma.userSession.findUnique.mockResolvedValueOnce({
      isActive: true,
      expiresAt: new Date(Date.now() + 60_000),
      user: { isSuspended: true, isDeleted: true },
    });
    const authStatus = await getServerAuthStatus();
    expect(authStatus.isAuthenticated).toBe(false);

    mockPrisma.user.findUnique.mockResolvedValueOnce({
      id: "user_fin_1",
      username: "creator_fin",
      isSuspended: false,
      isDeleted: true,
      profile: { isPublished: true },
      links: [],
      socials: [],
    });
    const pub = await getPublicProfileData("creator_fin");
    expect(pub).toBeNull();
  });
});
