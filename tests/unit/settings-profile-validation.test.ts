import { describe, it, expect, vi, beforeEach } from "vitest";

const { mockPrisma } = vi.hoisted(() => ({
  mockPrisma: {
    profile: { upsert: vi.fn() },
  },
}));

vi.mock("@/shared/db", () => ({ prisma: mockPrisma }));

import { updateCreatorProfileWithValidation } from "@/features/settings/server/profile-api.service";

const COPY = {
  profileAdvancedThemePaid: "Paid only",
  profileBadAccent: "Bad accent",
  profileBadAvatar: "Bad avatar",
  profileBadStyle: "Bad style",
};

describe("updateCreatorProfileWithValidation customBackground handling", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockPrisma.profile.upsert.mockResolvedValue({
      id: "prof_1",
      userId: "user_1",
      backgroundType: "THEME",
      customBackground: null,
    });
  });

  it("allows customBackground: null when using THEME background instead of coercing to 'null'", async () => {
    const res = await updateCreatorProfileWithValidation({
      userId: "user_1",
      userRole: "ADMIN",
      userName: "admin",
      body: { backgroundType: "THEME", customBackground: null },
      locale: "ar",
      copy: COPY,
    });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(mockPrisma.profile.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        update: expect.objectContaining({ backgroundType: "THEME", customBackground: null }),
      })
    );
  });

  it("rejects unsafe customBackground CSS values with HTTP 400", async () => {
    const res = await updateCreatorProfileWithValidation({
      userId: "user_1",
      userRole: "ADMIN",
      userName: "admin",
      body: { backgroundType: "IMAGE", customBackground: "javascript:alert(1)" },
      locale: "ar",
      copy: COPY,
    });

    expect(res.status).toBe(400);
    expect(res.body.error).toBe("قيمة الخلفية المخصصة غير صالحة أو غير آمنة");
    expect(mockPrisma.profile.upsert).not.toHaveBeenCalled();
  });
});
