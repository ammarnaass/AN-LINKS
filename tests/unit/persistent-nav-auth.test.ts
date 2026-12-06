import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import {
  setAuthCache,
  clearAuthCache,
  getCachedAuthUser,
  useCurrentUser,
  UserNavDropdown,
} from "@/features/auth";
import { LandingHeader } from "@/features/landing";

vi.mock("next-auth/react", () => ({
  SessionProvider: ({ children }: { children: React.ReactNode }) => children,
  useSession: vi.fn(),
  signOut: vi.fn(),
}));

import { useSession } from "next-auth/react";

describe("Persistent Navigation Auth & Session Security Invariants", () => {
  const originalLocalStorage = globalThis.localStorage;

  beforeEach(() => {
    vi.clearAllMocks();
    clearAuthCache();
  });

  afterEach(() => {
    if (originalLocalStorage === undefined) {
      delete (globalThis as Record<string, unknown>).localStorage;
    } else {
      Object.defineProperty(globalThis, "localStorage", {
        value: originalLocalStorage,
        configurable: true,
      });
    }
  });

  it("getCachedAuthUser() always returns null and setAuthCache scrubs spoofable localStorage", () => {
    const removeItem = vi.fn();
    Object.defineProperty(globalThis, "localStorage", {
      value: {
        getItem: vi.fn(() => JSON.stringify({ id: "spoofed", role: "ADMIN" })),
        setItem: vi.fn(),
        removeItem,
      },
      configurable: true,
    });
    Object.defineProperty(globalThis, "window", {
      value: globalThis,
      configurable: true,
    });

    expect(getCachedAuthUser()).toBeNull();

    setAuthCache({
      id: "u123",
      email: "creator@anlinks.dev",
      username: "creator_test",
      role: "ADMIN",
    });

    expect(getCachedAuthUser()).toBeNull();
    expect(removeItem).toHaveBeenCalledWith("an_auth_session");
  });

  it("useCurrentUser returns loading skeleton state (not cached user) when status is loading", () => {
    setAuthCache({
      id: "u123",
      email: "creator@anlinks.dev",
      username: "creator_test",
      role: "USER",
      name: "أحمد المبدع",
    });

    vi.mocked(useSession).mockReturnValue({
      data: null,
      status: "loading",
    } as any);

    let result: ReturnType<typeof useCurrentUser> | null = null;
    function TestHookComponent() {
      result = useCurrentUser();
      return null;
    }

    renderToStaticMarkup(React.createElement(TestHookComponent));

    expect(result).not.toBeNull();
    expect(result!.isLoading).toBe(true);
    expect(result!.isAuthenticated).toBe(false);
    expect(result!.isGuest).toBe(false);
    expect(result!.isAdmin).toBe(false);
    expect(result!.user).toBeNull();
  });

  it("renders clean loading skeletons on LandingHeader and UserNavDropdown when status is loading", () => {
    setAuthCache({
      id: "admin-99",
      email: "admin@anlinks.dev",
      username: "super_admin",
      role: "ADMIN",
      name: "المشرف العام",
    });

    vi.mocked(useSession).mockReturnValue({
      data: null,
      status: "loading",
    } as any);

    const headerHtml = renderToStaticMarkup(React.createElement(LandingHeader));
    expect(headerHtml).toContain("animate-pulse");
    expect(headerHtml).not.toContain('href="/login"');
    expect(headerHtml).not.toContain('href="/dashboard"');
    expect(headerHtml).not.toContain("المشرف العام");

    const dropdownHtml = renderToStaticMarkup(React.createElement(UserNavDropdown));
    expect(dropdownHtml).toContain("animate-pulse");
    expect(dropdownHtml).not.toContain("المشرف العام");
    expect(dropdownHtml).not.toContain("@super_admin");
    expect(dropdownHtml).not.toContain('href="/login"');
  });

  it("renders login and register links when unauthenticated", () => {
    vi.mocked(useSession).mockReturnValue({
      data: null,
      status: "unauthenticated",
    } as any);

    const headerHtml = renderToStaticMarkup(React.createElement(LandingHeader));
    expect(headerHtml).toContain('href="/login"');
    expect(headerHtml).toContain('href="/register"');
    expect(headerHtml).not.toContain('href="/dashboard"');

    const dropdownHtml = renderToStaticMarkup(React.createElement(UserNavDropdown));
    expect(dropdownHtml).toContain('href="/login"');
  });

  it("renders localized navigation and user handle for authenticated USER", () => {
    vi.mocked(useSession).mockReturnValue({
      data: {
        user: {
          id: "u123",
          email: "creator@anlinks.dev",
          username: "creator_test",
          role: "USER",
          name: "أحمد المبدع",
        },
      },
      status: "authenticated",
    } as any);

    let hookResult: ReturnType<typeof useCurrentUser> | null = null;
    function HookProbe() {
      hookResult = useCurrentUser();
      return null;
    }
    renderToStaticMarkup(React.createElement(HookProbe));
    expect(hookResult!.isAuthenticated).toBe(true);
    expect(hookResult!.isAdmin).toBe(false);
    expect(hookResult!.isOwner("creator_test")).toBe(true);
    expect(hookResult!.isOwner("someone_else")).toBe(false);

    const headerHtml = renderToStaticMarkup(React.createElement(LandingHeader));
    expect(headerHtml).toContain("المميزات");
    expect(headerHtml).toContain("الأسعار");
    expect(headerHtml).toContain('href="/dashboard"');
    expect(headerHtml).toContain("لوحة التحكم");
    expect(headerHtml).toContain("أحمد المبدع");
    expect(headerHtml).toContain("@creator_test");
    expect(headerHtml).not.toContain('href="/admin"');

    const dropdownHtml = renderToStaticMarkup(React.createElement(UserNavDropdown));
    expect(dropdownHtml).toContain("أحمد المبدع");
    expect(dropdownHtml).toContain("@creator_test");
    expect(dropdownHtml).not.toContain('title="مدير النظام"');
  });

  it("renders admin panel link and admin badge for authenticated ADMIN", () => {
    vi.mocked(useSession).mockReturnValue({
      data: {
        user: {
          id: "admin-99",
          email: "admin@anlinks.dev",
          username: "super_admin",
          role: "ADMIN",
          name: "المشرف العام",
        },
      },
      status: "authenticated",
    } as any);

    const headerHtml = renderToStaticMarkup(React.createElement(LandingHeader));
    expect(headerHtml).toContain('href="/admin"');
    expect(headerHtml).toContain("لوحة الإدارة");
    expect(headerHtml).toContain('href="/dashboard"');
    expect(headerHtml).toContain("@super_admin");

    const dropdownHtml = renderToStaticMarkup(React.createElement(UserNavDropdown));
    expect(dropdownHtml).toContain("المشرف العام");
    expect(dropdownHtml).toContain("@super_admin");
    expect(dropdownHtml).toContain('title="مدير النظام"');
  });
});
