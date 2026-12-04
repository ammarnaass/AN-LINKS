import { describe, it, expect, beforeAll, afterAll, vi } from "vitest";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { POST } from "@/app/api/bio/[username]/subscribe/route";
import { NextRequest } from "next/server";
import { prisma } from "@/shared/db";
import { CookieConsentBanner } from "@/shared/ui/CookieConsentBanner";
import { PwaInstallPrompt } from "@/shared/ui/PwaInstallPrompt";
import {
  hasCookieConsentDecision,
  shouldShowPwaPrompt,
} from "@/shared/ui/banner-coordination";

describe("Cookie Consent & Bio Newsletter Subscription Suite", () => {
  let testCreatorId: string;
  const testUsername = "newsletter_test_creator";
  const testEmail = "fan_subscriber@test.com";

  beforeAll(async () => {
    // Create test creator
    const user = await prisma.user.upsert({
      where: { username: testUsername },
      update: {},
      create: {
        email: "newsletter.creator@anlinks.dev",
        username: testUsername,
        role: "USER",
        profile: {
          create: {
            displayName: "مبدع النشرة التجريبي",
            isPublished: true,
          },
        },
      },
    });
    testCreatorId = user.id;
  });

  afterAll(async () => {
    // Clean up
    await prisma.creatorSubscriber.deleteMany({
      where: { creatorId: testCreatorId },
    });
    await prisma.profile.deleteMany({ where: { userId: testCreatorId } });
    await prisma.user.deleteMany({ where: { id: testCreatorId } });
    await prisma.$disconnect();
  });

  it("should reject subscription with empty or invalid email", async () => {
    const req = new NextRequest(
      `http://localhost:3000/api/bio/${testUsername}/subscribe`,
      {
        method: "POST",
        body: JSON.stringify({ email: "invalid-email" }),
      }
    );

    const res = await POST(req, { params: Promise.resolve({ username: testUsername }) });
    expect(res.status).toBe(400);
    const json = await res.json();
    expect(json.success).toBe(false);
  });

  it("should return 404 for non-existent creator username", async () => {
    const req = new NextRequest(
      "http://localhost:3000/api/bio/non_existent_creator_9999/subscribe",
      {
        method: "POST",
        body: JSON.stringify({ email: "subscriber@test.com" }),
      }
    );

    const res = await POST(req, {
      params: Promise.resolve({ username: "non_existent_creator_9999" }),
    });
    expect(res.status).toBe(404);
  });

  it("should successfully subscribe a user to creator newsletter", async () => {
    const req = new NextRequest(
      `http://localhost:3000/api/bio/${testUsername}/subscribe`,
      {
        method: "POST",
        body: JSON.stringify({ email: testEmail, name: "متابع وفي" }),
      }
    );

    const res = await POST(req, { params: Promise.resolve({ username: testUsername }) });
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.success).toBe(true);
    expect(json.subscriberId).toBeDefined();

    // Verify record in PostgreSQL
    const record = await prisma.creatorSubscriber.findUnique({
      where: {
        creatorId_email: {
          creatorId: testCreatorId,
          email: testEmail,
        },
      },
    });
    expect(record).toBeDefined();
    expect(record?.name).toBe("متابع وفي");
  });

  it("should handle duplicate subscription gracefully without database errors (idempotent)", async () => {
    const req = new NextRequest(
      `http://localhost:3000/api/bio/${testUsername}/subscribe`,
      {
        method: "POST",
        body: JSON.stringify({ email: testEmail, name: "اسم محدث" }),
      }
    );

    const res = await POST(req, { params: Promise.resolve({ username: testUsername }) });
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.success).toBe(true);

    const record = await prisma.creatorSubscriber.findUnique({
      where: {
        creatorId_email: {
          creatorId: testCreatorId,
          email: testEmail,
        },
      },
    });
    expect(record?.name).toBe("اسم محدث");
  });
});

describe("CookieConsentBanner & PwaInstallPrompt Collision Prevention", () => {
  const createMockStorage = (initial: Record<string, string> = {}) => {
    const store = new Map<string, string>(Object.entries(initial));
    return {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, val: string) => store.set(key, val),
      removeItem: (key: string) => store.delete(key),
      clear: () => store.clear(),
    };
  };

  it("suppresses PwaInstallPrompt while cookie consent is unresolved and uses logical RTL/LTR classes", () => {
    const originalWindow = globalThis.window;
    const mockStorage = createMockStorage();
    (globalThis as unknown as { window: unknown }).window = { localStorage: mockStorage };

    try {
      const cookieHtml = renderToStaticMarkup(
        React.createElement(CookieConsentBanner as React.ComponentType<{ initialVisible?: boolean }>, {
          initialVisible: true,
        })
      );
      const pwaHtml = renderToStaticMarkup(
        React.createElement(PwaInstallPrompt as React.ComponentType<{ initialVisible?: boolean }>, {
          initialVisible: true,
        })
      );

      // Cookie banner should be visible with logical directional styling (no physical left-/right-/text-right)
      expect(cookieHtml).toContain('role="region"');
      expect(cookieHtml).toContain("sm:end-6");
      expect(cookieHtml).toContain("text-start");
      expect(cookieHtml).not.toMatch(/\b(left-|right-|text-right|text-left)\b/);

      // PwaInstallPrompt must NOT render simultaneously while cookie consent is pending
      expect(pwaHtml).toBe("");
    } finally {
      (globalThis as unknown as { window: unknown }).window = originalWindow;
      vi.restoreAllMocks();
    }
  });

  it("allows PwaInstallPrompt to render with logical CSS once cookie consent is stored", () => {
    const originalWindow = globalThis.window;
    const mockStorage = createMockStorage({ anlinks_cookie_consent: "all" });
    (globalThis as unknown as { window: unknown }).window = { localStorage: mockStorage };

    try {
      const pwaHtml = renderToStaticMarkup(
        React.createElement(PwaInstallPrompt as React.ComponentType<{ initialVisible?: boolean }>, {
          initialVisible: true,
        })
      );

      expect(pwaHtml).toContain('role="banner"');
      expect(pwaHtml).toContain("sm:end-6");
      expect(pwaHtml).not.toMatch(/\b(left-|right-|text-right|text-left)\b/);
    } finally {
      (globalThis as unknown as { window: unknown }).window = originalWindow;
    }
  });

  it("enforces banner coordination rules via shouldShowPwaPrompt and hasCookieConsentDecision", () => {
    expect(
      shouldShowPwaPrompt({
        isPromptReady: true,
        isBannerVisible: true,
        hasConsentDecision: true,
      })
    ).toBe(false);
    expect(
      shouldShowPwaPrompt({
        isPromptReady: true,
        isBannerVisible: false,
        hasConsentDecision: false,
      })
    ).toBe(false);
    expect(
      shouldShowPwaPrompt({
        isPromptReady: true,
        isBannerVisible: false,
        hasConsentDecision: true,
      })
    ).toBe(true);

    const emptyStorage = createMockStorage();
    expect(hasCookieConsentDecision(emptyStorage)).toBe(false);
    const decidedStorage = createMockStorage({ anlinks_cookie_consent: "essential" });
    expect(hasCookieConsentDecision(decidedStorage)).toBe(true);
  });
});
