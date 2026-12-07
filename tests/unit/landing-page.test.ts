import { describe, it, expect, vi } from "vitest";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { sanitizeClaimUsername } from "@/features/landing";

vi.mock("next-auth/react", () => ({
  useSession: vi.fn().mockReturnValue({ data: null, status: "unauthenticated" }),
  signIn: vi.fn(),
  signOut: vi.fn(),
}));

vi.mock("next/headers", () => ({
  cookies: vi.fn().mockResolvedValue({ get: () => undefined }),
  headers: vi.fn().mockResolvedValue({ get: () => null }),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => "/",
}));

describe("Landing Page Handle Claim Validator", () => {
  it("should sanitize valid latin username", () => {
    const result = sanitizeClaimUsername("salman");
    expect(result.isValid).toBe(true);
    expect(result.username).toBe("salman");
    expect(result.targetUrl).toBe("/register?username=salman");
  });

  it("should strip leading @ and trim whitespace and convert to lowercase", () => {
    const result = sanitizeClaimUsername("  @Ammar-Dev  ");
    expect(result.isValid).toBe(true);
    expect(result.username).toBe("ammar-dev");
    expect(result.targetUrl).toBe("/register?username=ammar-dev");
  });

  it("should reject empty or whitespace-only inputs gracefully", () => {
    const result = sanitizeClaimUsername("   ");
    expect(result.isValid).toBe(false);
    expect(result.username).toBe("");
    expect(result.targetUrl).toBe("/register");
    expect(result.error).toBe("يرجى إدخال اسم مستخدم");
  });

  it("should reject usernames with invalid characters", () => {
    const result = sanitizeClaimUsername("user!@#$");
    expect(result.isValid).toBe(false);
    expect(result.error).toBe("اسم المستخدم يجب أن يحتوي على أحرف إنجليزية وأرقام وشرطة فقط");
  });

  it("should reject usernames that are too short or too long", () => {
    expect(sanitizeClaimUsername("a").isValid).toBe(false);
    expect(sanitizeClaimUsername("a".repeat(31)).isValid).toBe(false);
  });
});

describe("LandingHeader Component", () => {
  it("should render logo, login link, and register CTA button", async () => {
    const { LandingHeader } = await import("@/features/landing");
    const html = renderToStaticMarkup(React.createElement(LandingHeader));
    expect(html).toContain("<header");
    expect(html).toContain('href="/login"');
    expect(html).toContain('href="/register"');
  });
});

describe("LandingFooter Component", () => {
  it("should render copyright, legal links, and platform mission", async () => {
    const { LandingFooter } = await import("@/features/landing");
    const html = renderToStaticMarkup(React.createElement(LandingFooter));
    expect(html).toContain("<footer");
    expect(html).toContain("AN LINKS");
  });
});

describe("HeroSection Component", () => {
  it("should export HeroSection component properly", async () => {
    const { HeroSection } = await import("@/features/landing");
    expect(HeroSection).toBeDefined();
    expect(typeof HeroSection).toBe("function");
  });
});

describe("PhoneMockup Component", () => {
  it("should export PhoneMockup component", async () => {
    const { PhoneMockup } = await import("@/features/landing");
    expect(PhoneMockup).toBeDefined();
    expect(typeof PhoneMockup).toBe("function");
  });
});

describe("FeaturesSection Component", () => {
  it("should export FeaturesSection component", async () => {
    const { FeaturesSection } = await import("@/features/landing");
    expect(FeaturesSection).toBeDefined();
    expect(typeof FeaturesSection).toBe("function");
  });
});

describe("HowItWorksSection Component", () => {
  it("should export HowItWorksSection component", async () => {
    const { HowItWorksSection } = await import("@/features/landing");
    expect(HowItWorksSection).toBeDefined();
    expect(typeof HowItWorksSection).toBe("function");
  });
});

describe("Root Landing Page Integration", () => {
  it("should export generateMetadata and default LandingPage component", async () => {
    const pageModule = await import("@/app/page");
    expect(pageModule.default).toBeDefined();
    expect(typeof pageModule.default).toBe("function");
    expect(typeof pageModule.generateMetadata).toBe("function");
    const meta = await pageModule.generateMetadata();
    expect(String(meta.title)).toContain("AN LINKS");
  });
});
