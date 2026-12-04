import { describe, it, expect, vi, beforeEach } from "vitest";
import { getServerAuthStatus } from "@/features/auth/server/session-guard";

vi.mock("next-auth", () => ({
  getServerSession: vi.fn(),
}));

vi.mock("@/shared/db", () => ({
  prisma: {
    userSession: {
      findUnique: vi.fn(),
      update: vi.fn().mockResolvedValue({}),
    },
  },
}));

import { getServerSession } from "next-auth";
import { prisma } from "@/shared/db";

describe("Admin Role Strictly Enforced RBAC Suite", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(prisma.userSession.findUnique).mockResolvedValue({
      isActive: true,
      expiresAt: null,
    } as any);
  });

  it("does NOT elevate hardcoded admin@anlinks.dev email when session role is USER", async () => {
    vi.mocked(getServerSession).mockResolvedValueOnce({
      user: {
        id: "admin-1",
        email: "admin@anlinks.dev",
        username: "sysadmin",
        role: "USER",
        sessionToken: "tok_admin_1",
      },
    });

    const status = await getServerAuthStatus();
    expect(status.isAuthenticated).toBe(true);
    expect(status.isAdmin).toBe(false);
    expect(status.user?.role).toBe("USER");
  });

  it("recognizes verified ADMIN role cleanly", async () => {
    vi.mocked(getServerSession).mockResolvedValueOnce({
      user: {
        id: "admin-1",
        email: "admin@anlinks.dev",
        username: "sysadmin",
        role: "ADMIN",
        sessionToken: "tok_admin_2",
      },
    });

    const status = await getServerAuthStatus();
    expect(status.isAuthenticated).toBe(true);
    expect(status.isAdmin).toBe(true);
    expect(status.user?.role).toBe("ADMIN");
  });

  it("recognizes standard user as non-admin", async () => {
    vi.mocked(getServerSession).mockResolvedValueOnce({
      user: {
        id: "user-1",
        email: "normal@example.com",
        username: "normaluser",
        role: "USER",
        sessionToken: "tok_user_1",
      },
    });

    const status = await getServerAuthStatus();
    expect(status.isAuthenticated).toBe(true);
    expect(status.isAdmin).toBe(false);
    expect(status.user?.role).toBe("USER");
  });
});
