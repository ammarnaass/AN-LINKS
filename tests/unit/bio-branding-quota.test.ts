import { describe, it, expect, vi, beforeEach } from "vitest";
import { prisma } from "@/shared/db";
import { getPublicProfileData } from "@/features/bio/services/profile.service";

vi.mock("@/shared/db", () => ({
  prisma: {
    user: { findUnique: vi.fn() },
    digitalProduct: { findMany: vi.fn() },
    consultationService: { findMany: vi.fn() },
    paymentGateway: { findMany: vi.fn() },
    userSubscription: { findUnique: vi.fn() },
  },
}));

describe("Public Bio allowRemoveBranding quota propagation", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(prisma.user.findUnique).mockResolvedValue({
      id: "u1",
      username: "pro_user",
      isSuspended: false,
      profile: { displayName: "Pro", isPublished: true },
      links: [],
      socials: [],
    } as any);
    vi.mocked(prisma.digitalProduct.findMany).mockResolvedValue([]);
    vi.mocked(prisma.consultationService.findMany).mockResolvedValue([]);
    vi.mocked(prisma.paymentGateway.findMany).mockResolvedValue([]);
  });

  it("returns allowRemoveBranding: true when creator has active subscription with allowRemoveBranding quota", async () => {
    vi.mocked(prisma.userSubscription.findUnique).mockResolvedValueOnce({
      status: "ACTIVE",
      billingCycle: "MONTHLY",
      currentPeriodEnd: new Date(Date.now() + 86400_000),
      plan: { quotas: { allowRemoveBranding: true } },
    } as any);

    const data = await getPublicProfileData("pro_user");
    expect(data).not.toBeNull();
    expect((data as any).allowRemoveBranding).toBe(true);
  });

  it("returns allowRemoveBranding: false when creator subscription is expired or lacks quota", async () => {
    vi.mocked(prisma.userSubscription.findUnique).mockResolvedValueOnce({
      status: "ACTIVE",
      billingCycle: "MONTHLY",
      currentPeriodEnd: new Date(Date.now() - 86400_000),
      plan: { quotas: { allowRemoveBranding: true } },
    } as any);

    const expiredData = await getPublicProfileData("pro_user");
    expect((expiredData as any).allowRemoveBranding).toBe(false);
  });
});
