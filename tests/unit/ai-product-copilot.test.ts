import { describe, it, expect, vi, beforeEach } from "vitest";
import { prisma } from "@/shared/db";
import {
  generateProductBlueprint,
  publishAiProductDirectly,
} from "@/features/ai/server/ai-product-copilot.service";
import { synthesizePdfDocument } from "@/features/ai/server/pdf-synthesizer";

vi.mock("@/shared/db", () => ({
  prisma: {
    user: {
      findUnique: vi.fn(),
    },
    digitalProduct: {
      create: vi.fn(),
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
});
