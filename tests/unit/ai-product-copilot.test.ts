import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { prisma } from "@/shared/db";
import {
  generateProductBlueprint,
  publishAiProductDirectly,
} from "@/features/ai/server/ai-product-copilot.service";
import {
  synthesizePdfDocument,
  renderBlueprintHtmlGuide,
} from "@/features/ai/server/pdf-synthesizer";

vi.mock("@/shared/db", () => ({
  prisma: {
    user: {
      findUnique: vi.fn(),
    },
    digitalProduct: {
      create: vi.fn(),
      update: vi.fn(),
    },
  },
}));

describe("AI Digital Product Studio Co-Pilot", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("generateProductBlueprint", () => {
    it("throws error if topic is empty", async () => {
      await expect(generateProductBlueprint({ topic: "" })).rejects.toThrow(
        "عنوان أو موضوع المنتج الرقمي مطلوب"
      );
    });

    it("generates complete structured blueprint with chapters and marketing copy", async () => {
      const blueprint = await generateProductBlueprint({
        topic: "الاستثمار في الصكوك",
        targetAudience: "المستثمرون الأفراد",
      });

      expect(blueprint.title).toContain("الاستثمار في الصكوك");
      expect(blueprint.targetAudience).toBe("المستثمرون الأفراد");
      expect(blueprint.suggestedPrice).toBe(149.0);
      expect(blueprint.currency).toBe("SAR");
      expect(blueprint.chapters).toHaveLength(3);
      expect(blueprint.chapters[0].title).toContain("مقدمة وأساسيات");
      expect(blueprint.chapters[0].keyTakeaways.length).toBeGreaterThan(0);
      expect(blueprint.marketingCopy.headline).toContain("الاستثمار في الصكوك");
      expect(blueprint.marketingCopy.highlights).toHaveLength(3);
    });
  });

  describe("synthesizePdfDocument", () => {
    it("produces standard binary PDF 1.4 buffer with correct header and trailer", async () => {
      const blueprint = await generateProductBlueprint({
        topic: "التجارة الإلكترونية 2026",
      });

      const pdfBuf = synthesizePdfDocument(blueprint);

      expect(Buffer.isBuffer(pdfBuf)).toBe(true);
      expect(pdfBuf.length).toBeGreaterThan(100);

      const pdfStr = pdfBuf.toString("utf-8");
      expect(pdfStr.startsWith("%PDF-1.4")).toBe(true);
      expect(pdfStr.trimEnd().endsWith("%%EOF")).toBe(true);
      expect(pdfStr).toContain("التجارة الإلكترونية");
    });
  });

  describe("publishAiProductDirectly", () => {
    it("throws error if creator does not exist", async () => {
      vi.mocked(prisma.user.findUnique).mockResolvedValueOnce(null);

      const blueprint = await generateProductBlueprint({ topic: "اختبار" });
      await expect(
        publishAiProductDirectly({
          creatorId: "non_existent",
          blueprint,
        })
      ).rejects.toThrow("صانع المحتوى غير موجود");
    });

    it("creates active digital product in DB with generated data and returns sales URL", async () => {
      vi.mocked(prisma.user.findUnique).mockResolvedValueOnce({
        id: "creator_123",
        username: "saud_expert",
      } as any);

      vi.mocked(prisma.digitalProduct.create).mockResolvedValueOnce({
        id: "prod_ai_456",
        creatorId: "creator_123",
        title: "دليل العملات المشفرة",
        price: 149.0,
        currency: "SAR",
        fileUrl: "data:application/pdf;base64,JVBERi0xLjQK...",
        isActive: true,
      } as any);

      const blueprint = await generateProductBlueprint({ topic: "العملات المشفرة" });
      const result = await publishAiProductDirectly({
        creatorId: "creator_123",
        blueprint,
      });

      expect(result.productId).toBe("prod_ai_456");
      expect(result.salesUrl).toBe("https://anlinks.dev/saud_expert?product=prod_ai_456");
      expect(prisma.digitalProduct.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            creatorId: "creator_123",
            price: 149.0,
            productType: "DIGITAL",
            isActive: true,
          }),
        })
      );
    });
  });

  describe("Gemini LLM Blueprint & Arabic UTF-8 HTML Guide", () => {
    const origKey = process.env.GEMINI_API_KEY;
    afterEach(() => {
      process.env.GEMINI_API_KEY = origKey;
      vi.restoreAllMocks();
    });

    it("calls Gemini 2.5 Flash when GEMINI_API_KEY is configured and parses structured JSON", async () => {
      process.env.GEMINI_API_KEY = "test_gemini_key";
      const geminiPayload = {
        title: "دليل التجارة بالذكاء الاصطناعي",
        subtitle: "خارطة عملية من الصفر",
        description: "دليل متكامل للتنفيذ.",
        targetAudience: "رواد الأعمال",
        suggestedPrice: 95,
        currency: "SAR",
        chapters: [
          {
            chapterNumber: 1,
            title: "البداية الذكية",
            summary: "ملخص عملي",
            keyTakeaways: ["تحديد السوق"],
            contentMarkdown: "# البداية",
          },
        ],
        marketingCopy: {
          headline: "ابدأ اليوم",
          highlights: ["عملي", "مباشر", "محدّث"],
          callToAction: "احصل على النسخة",
        },
      };

      const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            candidates: [{ content: { parts: [{ text: JSON.stringify(geminiPayload) }] } }],
          }),
          { status: 200 }
        )
      );

      const bp = await generateProductBlueprint({ topic: "التجارة بالذكاء الاصطناعي" });
      expect(fetchSpy).toHaveBeenCalledTimes(1);
      expect(bp.title).toBe("دليل التجارة بالذكاء الاصطناعي");
      expect(bp.suggestedPrice).toBe(95);
    });

    it("renders RTL UTF-8 Arabic printable guide HTML without corrupted glyph encoding", async () => {
      const blueprint = await generateProductBlueprint({ topic: "التسويق بالمحتوى" });
      const html = renderBlueprintHtmlGuide(blueprint, "أحمد");
      expect(html).toContain('dir="rtl"');
      expect(html).toContain("charset=\"utf-8\"");
      expect(html).toContain("التسويق بالمحتوى");
      expect(html).toContain("window.print()");
    });
  });
});
