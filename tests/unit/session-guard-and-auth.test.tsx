import { describe, it, expect, vi, beforeEach } from "vitest";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import {
  getServerAuthStatus,
  requireAuth,
  requireAdmin,
} from "@/features/auth/server/session-guard";
import { authOptions } from "@/features/auth/server/auth.options";
import { SESSION_TOKEN_SYMBOL } from "@/features/auth/server/auth-constants";
import { revokeAllOtherSessions } from "@/features/auth/server/session.service";
import { BioOwnerBar } from "@/features/bio/components/BioOwnerBar";
import { setAuthCache, clearAuthCache } from "@/features/auth/hooks/useCurrentUser";
import RootLayout from "@/app/layout";

vi.mock("next/font/google", () => {
  const font = () => ({ variable: "--font-test", className: "font-test" });
  return {
    Cairo: font,
    Tajawal: font,
    IBM_Plex_Sans_Arabic: font,
    Almarai: font,
    Readex_Pro: font,
  };
});

const { mockCookies } = vi.hoisted(() => ({
  mockCookies: vi.fn(),
}));

vi.mock("next/headers", () => ({
  cookies: mockCookies,
}));

// Mock next-auth
vi.mock("next-auth", () => ({
  getServerSession: vi.fn(),
}));

// Mock next-auth/react
vi.mock("next-auth/react", () => ({
  useSession: vi.fn(),
  signOut: vi.fn(),
}));

// Mock shared db
vi.mock("@/shared/db", () => ({
  prisma: {
    user: {
      findUnique: vi.fn(),
    },
    userSession: {
      findUnique: vi.fn(),
      updateMany: vi.fn(),
    },
  },
}));

import { getServerSession } from "next-auth";
import { useSession } from "next-auth/react";
import { prisma } from "@/shared/db";

describe("Session Guard & Auth State Suite", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    clearAuthCache();
    mockCookies.mockResolvedValue({
      get: () => undefined,
      getAll: () => [],
    });
  });

  describe("Server Session Guard (getServerAuthStatus, requireAuth, requireAdmin)", () => {
    it("returns unauthenticated when no session is present", async () => {
      vi.mocked(getServerSession).mockResolvedValueOnce(null);

      const status = await getServerAuthStatus();
      expect(status.isAuthenticated).toBe(false);
      expect(status.isRegistered).toBe(false);
      expect(status.user).toBeNull();
    });

    it("returns authenticated when session is valid and active in DB", async () => {
      vi.mocked(getServerSession).mockResolvedValueOnce({
        user: {
          id: "u123",
          username: "sami_creator",
          role: "USER",
          sessionToken: "tok_abc_123",
        },
      } as unknown as any);

      vi.mocked(prisma.userSession.findUnique).mockResolvedValueOnce({
        isActive: true,
      } as any);

      const status = await getServerAuthStatus();
      expect(status.isAuthenticated).toBe(true);
      expect(status.isRegistered).toBe(true);
      expect(status.isAdmin).toBe(false);
      expect(status.user?.username).toBe("sami_creator");
    });

    it("rejects session if token was revoked in database", async () => {
      vi.mocked(getServerSession).mockResolvedValueOnce({
        user: {
          id: "u123",
          username: "sami_creator",
          role: "USER",
          sessionToken: "tok_revoked",
        },
      } as unknown as any);

      vi.mocked(prisma.userSession.findUnique).mockResolvedValueOnce({
        isActive: false,
      } as any);

      const status = await getServerAuthStatus();
      expect(status.isAuthenticated).toBe(false);
      expect(status.isRegistered).toBe(false);
      expect(status.user).toBeNull();
    });

    it("throws UNAUTHORIZED on requireAuth when not logged in", async () => {
      vi.mocked(getServerSession).mockResolvedValueOnce(null);
      await expect(requireAuth()).rejects.toThrow("UNAUTHORIZED");
    });

    it("throws FORBIDDEN on requireAdmin when role is not ADMIN", async () => {
      vi.mocked(getServerSession).mockResolvedValueOnce({
        user: { id: "u1", username: "creator", role: "USER", sessionToken: "tok1" },
      } as unknown as any);
      vi.mocked(prisma.userSession.findUnique).mockResolvedValueOnce({ isActive: true } as any);

      await expect(requireAdmin()).rejects.toThrow("FORBIDDEN");
    });

    it("passes requireAdmin when user role is ADMIN", async () => {
      vi.mocked(getServerSession).mockResolvedValueOnce({
        user: { id: "u_admin", username: "admin_user", role: "ADMIN", sessionToken: "tok_admin" },
      } as unknown as any);
      vi.mocked(prisma.userSession.findUnique).mockResolvedValueOnce({ isActive: true } as any);

      const user = await requireAdmin();
      expect(user.role).toBe("ADMIN");
      expect(user.username).toBe("admin_user");
    });
  });

  describe("revokeAllOtherSessions Service", () => {
    it("revokes all active sessions except current token", async () => {
      vi.mocked(prisma.userSession.updateMany).mockResolvedValueOnce({ count: 3 } as any);

      const count = await revokeAllOtherSessions("u123", "current_token_active");
      expect(count).toBe(3);
      expect(prisma.userSession.updateMany).toHaveBeenCalledWith({
        where: {
          userId: "u123",
          isActive: true,
          sessionToken: { not: "current_token_active" },
        },
        data: { isActive: false },
      });
    });
  });

  describe("BioOwnerBar Detection", () => {
    it("renders owner control bar when visitor is the profile owner", () => {
      setAuthCache({
        id: "u1",
        username: "faisal_tech",
        role: "USER",
        name: "فيصل",
      });

      vi.mocked(useSession).mockReturnValue({
        data: {
          user: { username: "faisal_tech", role: "USER" },
        },
        status: "authenticated",
      } as any);

      const html = renderToStaticMarkup(<BioOwnerBar username="faisal_tech" />);
      expect(html).toContain("أنت تتصفح صفحتك الشخصية");
      expect(html).toContain('href="/dashboard"');
      expect(html).toContain('href="/dashboard/appearance"');
      expect(html).toContain('href="/dashboard/analytics"');
    });

    it("returns null when visitor is guest or viewing someone else profile", () => {
      vi.mocked(useSession).mockReturnValue({
        data: null,
        status: "unauthenticated",
      } as any);

      const html = renderToStaticMarkup(<BioOwnerBar username="faisal_tech" />);
      expect(html).toBe("");
    });
  });

  describe("authOptions.callbacks.session & Single-Pass Session Guard", () => {
    it("propagates token.sessionToken via non-enumerable SESSION_TOKEN_SYMBOL while hiding it from session.user", async () => {
      const sessionCb = authOptions.callbacks!.session!;
      const out = await sessionCb({
        session: {
          user: { name: "Sami", email: "sami@example.com" },
          expires: "2099-01-01",
        } as any,
        token: {
          id: "u_sami",
          username: "sami",
          role: "USER",
          sessionToken: "tok_prop_123",
        },
        user: {} as any,
        newSession: undefined,
        trigger: "update",
      });

      expect((out.user as any).sessionToken).toBeUndefined();
      expect((out as unknown as Record<symbol, unknown>)[SESSION_TOKEN_SYMBOL]).toBe("tok_prop_123");
      expect((out.user as any).id).toBe("u_sami");
    });

    it("returns { expires } without user when requires2fa proof fails", async () => {
      mockCookies.mockResolvedValueOnce({
        get: () => undefined,
        getAll: () => [],
      });

      const sessionCb = authOptions.callbacks!.session!;
      const out = await sessionCb({
        session: {
          user: { name: "Sami", email: "sami@example.com" },
          expires: "2099-01-01",
        } as any,
        token: {
          id: "u_sami",
          username: "sami",
          role: "USER",
          sessionToken: "tok_2fa_missing",
          requires2fa: true,
        },
        user: {} as any,
        newSession: undefined,
        trigger: "update",
      });

      expect(out).toEqual({ expires: "2099-01-01" });
      expect((out as any).user).toBeUndefined();
    });

    it("avoids duplicate userSession DB query in getServerAuthStatus when jwt/session callbacks already verified it", async () => {
      vi.mocked(prisma.user.findUnique).mockResolvedValueOnce({
        role: "USER",
        username: "sami",
        email: "sami@example.com",
        isSuspended: false,
        profile: { avatarUrl: null, displayName: "سامي" },
      } as any);
      vi.mocked(prisma.userSession.findUnique).mockResolvedValueOnce({
        isActive: true,
        expiresAt: new Date(Date.now() + 60_000),
      } as any);
      vi.mocked(prisma.userSession.updateMany).mockResolvedValueOnce({ count: 1 } as any);

      const token = await authOptions.callbacks!.jwt!({
        token: { id: "u_sami", sessionToken: "tok_single_pass" },
      } as any);

      const session = await authOptions.callbacks!.session!({
        session: {
          user: { name: "سامي", email: "sami@example.com" },
          expires: "2099-01-01",
        } as any,
        token,
        user: {} as any,
        newSession: undefined,
        trigger: "update",
      });

      vi.mocked(prisma.userSession.findUnique).mockClear();
      vi.mocked(getServerSession).mockResolvedValueOnce(session as any);

      const status = await getServerAuthStatus();
      expect(status.isAuthenticated).toBe(true);
      expect(status.sessionToken).toBe("tok_single_pass");
      expect(prisma.userSession.findUnique).not.toHaveBeenCalled();
      expect(prisma.userSession.updateMany).toHaveBeenCalledWith({
        where: { sessionToken: "tok_single_pass", isActive: true },
        data: { lastActive: expect.any(Date) },
      });
    });
  });

  describe("RootLayout Session Cookie Gate", () => {
    it("skips getServerSession when no NextAuth session cookie exists", async () => {
      mockCookies.mockResolvedValueOnce({
        get: () => undefined,
        getAll: () => [{ name: "anlinks_locale", value: "ar" }],
      });

      await RootLayout({ children: <div>public</div> });
      expect(getServerSession).not.toHaveBeenCalled();
    });

    it("calls getServerSession when a NextAuth session cookie (including chunked) exists", async () => {
      mockCookies.mockResolvedValueOnce({
        get: () => undefined,
        getAll: () => [{ name: "__Secure-next-auth.session-token.0", value: "chunk0" }],
      });
      vi.mocked(getServerSession).mockResolvedValueOnce(null);

      await RootLayout({ children: <div>authed</div> });
      expect(getServerSession).toHaveBeenCalledTimes(1);
    });
  });
});
