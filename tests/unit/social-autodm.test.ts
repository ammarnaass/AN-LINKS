import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { prisma } from "@/shared/db";
import {
  normalizeText,
  matchKeywordInComment,
  resolveDestinationUrl,
  createAutoDmRule,
  getUserAutoDmRules,
  dispatchAutoDmEvent,
  deleteAutoDmRule,
} from "@/features/social-commerce/server/social-autodm.service";

vi.mock("@/shared/db", () => ({
  prisma: {
    socialAutoDmRule: {
      create: vi.fn(),
      findMany: vi.fn(),
      deleteMany: vi.fn(),
      update: vi.fn(),
    },
    user: {
      findUnique: vi.fn(),
    },
    socialAutoDmLog: {
      create: vi.fn(),
    },
    $transaction: vi.fn(),
  },
}));

describe("Social Commerce Auto-DM Engine (Instagram / TikTok)", () => {
  const testUserId = "usr_autodm_creator";

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("normalizes Arabic and English text and handles diacritics", () => {
    expect(normalizeText("  رَابِطٌ  ")).toBe("رابط");
    expect(normalizeText("إحجز الآن")).toBe("احجز الان");
    expect(normalizeText("COURSE Link ")).toBe("course link");
  });

  it("matches keywords accurately in user comments", () => {
    expect(matchKeywordInComment("ممكن الرابط لو سمحت؟", "رابط")).toBe(true);
    expect(matchKeywordInComment("أريد احجز موعد", "احجز")).toBe(true);
    expect(matchKeywordInComment("Send me the LINK please", "link")).toBe(true);
    expect(matchKeywordInComment("كلام عام لا علاقة له", "رابط")).toBe(false);
  });

  it("resolves destination URLs based on target type", () => {
    expect(resolveDestinationUrl({ targetType: "BIO" }, "ammar")).toBe("https://anlinks.dev/ammar");
    expect(resolveDestinationUrl({ targetType: "PRODUCT", targetId: "prod_123" }, "ammar")).toBe(
      "https://anlinks.dev/ammar?product=prod_123"
    );
    expect(resolveDestinationUrl({ targetType: "SERVICE", targetId: "srv_456" }, "ammar")).toBe(
      "https://anlinks.dev/ammar?service=srv_456"
    );
    expect(
      resolveDestinationUrl({ targetType: "CUSTOM_URL", customUrl: "https://custom.com/offer" }, "ammar")
    ).toBe("https://custom.com/offer");
  });

  it("creates rule, matches comment, dispatches DM, and tracks analytics", async () => {
    const mockRule = {
      id: "rule_123",
      userId: testUserId,
      platform: "INSTAGRAM",
      triggerKeyword: "دورة",
      replyMessage: "أهلاً بك! هذا رابط التسجيل في الدورة: {url}",
      targetType: "CUSTOM_URL",
      targetId: null,
      customUrl: "https://anlinks.dev/course",
      isActive: true,
      sentCount: 0,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    vi.mocked(prisma.socialAutoDmRule.create).mockResolvedValueOnce(mockRule as any);
    vi.mocked(prisma.socialAutoDmRule.findMany).mockResolvedValue([mockRule as any]);
    vi.mocked(prisma.user.findUnique).mockResolvedValueOnce({
      username: "ammar",
      isSuspended: false,
    } as any);
    vi.mocked(prisma.$transaction).mockResolvedValueOnce([{}, {}] as any);

    // 1. Create rule
    const rule = await createAutoDmRule(testUserId, {
      platform: "INSTAGRAM",
      triggerKeyword: "دورة",
      replyMessage: "أهلاً بك! هذا رابط التسجيل في الدورة: {url}",
      targetType: "CUSTOM_URL",
      customUrl: "https://anlinks.dev/course",
    });

    expect(rule.id).toBe("rule_123");
    expect(rule.triggerKeyword).toBe("دورة");

    // 2. Query user rules
    const rules = await getUserAutoDmRules(testUserId);
    expect(rules.length).toBe(1);

    // 3. Dispatch matching comment
    const dispatchMatch = await dispatchAutoDmEvent({
      userId: testUserId,
      platform: "INSTAGRAM",
      commentText: "أبغى تفاصيل الدورة لو سمحت",
      commenterHandle: "@saudi_fan",
    });

    expect(dispatchMatch.matched).toBe(true);
    expect(dispatchMatch.status).toBe("SIMULATED");
    expect(dispatchMatch.messageSent).toContain("https://anlinks.dev/course");

    // 4. Dispatch non-matching comment
    vi.mocked(prisma.user.findUnique).mockResolvedValueOnce({
      username: "ammar",
      isSuspended: false,
    } as any);
    const dispatchNoMatch = await dispatchAutoDmEvent({
      userId: testUserId,
      platform: "INSTAGRAM",
      commentText: "صباح الخير بوست رائع",
      commenterHandle: "@visitor",
    });
    expect(dispatchNoMatch.matched).toBe(false);

    // 5. Delete rule
    vi.mocked(prisma.socialAutoDmRule.deleteMany).mockResolvedValueOnce({ count: 1 } as any);
    const deleted = await deleteAutoDmRule(testUserId, "rule_123");
    expect(deleted).toBe(true);
  });

  describe("Meta Graph API Live Dispatch & Platform Guards", () => {
    const origToken = process.env.META_ACCESS_TOKEN;
    const origEnv = process.env.NODE_ENV;

    afterEach(() => {
      process.env.META_ACCESS_TOKEN = origToken;
      (process.env as Record<string, string | undefined>).NODE_ENV = origEnv;
      vi.restoreAllMocks();
    });

    it("executes real Graph API POST when META_ACCESS_TOKEN is present and records FAILED on HTTP error", async () => {
      process.env.META_ACCESS_TOKEN = "meta_live_token_123";
      vi.mocked(prisma.user.findUnique).mockResolvedValueOnce({ username: "ammar", isSuspended: false } as any);
      vi.mocked(prisma.socialAutoDmRule.findMany).mockResolvedValueOnce([
        { id: "rule_live", userId: testUserId, platform: "INSTAGRAM", triggerKeyword: "رابط", replyMessage: "تفضل {url}", targetType: "BIO", isActive: true } as any,
      ]);

      const fetchSpy = vi
        .spyOn(globalThis, "fetch")
        .mockResolvedValueOnce(new Response(JSON.stringify({ error: { message: "Invalid recipient" } }), { status: 400 }));

      const res = await dispatchAutoDmEvent({
        userId: testUserId,
        platform: "INSTAGRAM",
        commentText: "ارسل الرابط",
        commenterHandle: "17841400001",
      });

      expect(fetchSpy).toHaveBeenCalledWith(
        expect.stringContaining("https://graph.facebook.com/v21.0/me/messages"),
        expect.objectContaining({ method: "POST" })
      );
      expect(res.matched).toBe(true);
      expect(res.status).toBe("FAILED");
    });

    it.each(["TIKTOK", "X"] as const)(
      "never calls graph.facebook.com for %s and fails without incrementing triggerCount",
      async (platform) => {
        process.env.META_ACCESS_TOKEN = "meta_live_token_123";
        vi.mocked(prisma.user.findUnique).mockResolvedValueOnce({ username: "ammar", isSuspended: false } as any);
        vi.mocked(prisma.socialAutoDmRule.findMany).mockResolvedValueOnce([
          { id: `rule_${platform}`, userId: testUserId, platform, triggerKeyword: "رابط", replyMessage: "تفضل {url}", targetType: "BIO", isActive: true } as any,
        ]);

        const fetchSpy = vi.spyOn(globalThis, "fetch");
        const res = await dispatchAutoDmEvent({
          userId: testUserId,
          platform,
          commentText: "ارسل الرابط",
          commenterHandle: "@user_handle",
        });

        expect(fetchSpy).not.toHaveBeenCalled();
        expect(res.matched).toBe(true);
        expect(res.status).toBe("FAILED");
        expect(res.error).toBe("UNSUPPORTED_PLATFORM");
        expect(prisma.socialAutoDmRule.update).not.toHaveBeenCalled();
      }
    );

    it("fails explicitly in production when INSTAGRAM META_ACCESS_TOKEN is missing", async () => {
      (process.env as Record<string, string | undefined>).NODE_ENV = "production";
      delete process.env.META_ACCESS_TOKEN;

      vi.mocked(prisma.user.findUnique).mockResolvedValueOnce({ username: "ammar", isSuspended: false } as any);
      vi.mocked(prisma.socialAutoDmRule.findMany).mockResolvedValueOnce([
        { id: "rule_ig_prod", userId: testUserId, platform: "INSTAGRAM", triggerKeyword: "رابط", replyMessage: "تفضل {url}", targetType: "BIO", isActive: true } as any,
      ]);

      const fetchSpy = vi.spyOn(globalThis, "fetch");
      const res = await dispatchAutoDmEvent({
        userId: testUserId,
        platform: "INSTAGRAM",
        commentText: "ارسل الرابط",
        commenterHandle: "17841400001",
      });

      expect(fetchSpy).not.toHaveBeenCalled();
      expect(res.matched).toBe(true);
      expect(res.status).toBe("FAILED");
      expect(res.error).toBe("META_ACCESS_TOKEN_NOT_CONFIGURED");
      expect(prisma.socialAutoDmRule.update).not.toHaveBeenCalled();
    });
  });
});
