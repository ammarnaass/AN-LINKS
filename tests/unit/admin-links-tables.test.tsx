import { describe, it, expect, vi, beforeEach } from "vitest";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { PlatformsTable } from "@/features/admin/components/links/PlatformsTable";
import { PlatformModal } from "@/features/admin/components/links/PlatformModal";
import { LinksModerationTable } from "@/features/admin/components/links/LinksModerationTable";
import { AnalyticsDeviceCountryCards } from "@/features/admin/components/links/AnalyticsDeviceCountryCards";
import { PlatformDTO } from "@/features/links/types/links.types";
import { AdminLinkItem } from "@/features/admin/types/admin.types";

const mockPlatform: PlatformDTO = {
  id: "plat-yt",
  slug: "youtube",
  nameAr: "يوتيوب",
  nameEn: "YouTube",
  category: "VIDEO",
  defaultIcon: "youtube",
  brandColor: "#FF0000",
  domainPattern: "youtube.com|youtu.be",
  urlPlaceholder: "https://youtube.com/@channel",
  isEnabled: true,
  isVerified: true,
  sortOrder: 1,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-02T00:00:00.000Z",
  _count: { links: 12, clicks: 350 },
};

const mockAdminLink: AdminLinkItem = {
  id: "link-1",
  title: "قناتي الرسمية",
  url: "https://youtube.com/@official",
  clicksCount: 88,
  isActive: true,
  isPinned: true,
  isArchived: false,
  user: { id: "user-1", name: "صانع محتوى", email: "creator@example.com", username: "creator_sa" },
  platform: { id: "plat-yt", slug: "youtube", nameAr: "يوتيوب", nameEn: "YouTube", brandColor: "#FF0000" },
  createdAt: "2026-02-01T00:00:00.000Z",
};

describe("Admin Links Tables & Modals Suite", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("PlatformsTable Component", () => {
    it("renders table rows with platform metadata, badge, and action buttons", () => {
      const html = renderToStaticMarkup(
        <PlatformsTable
          platforms={[mockPlatform]}
          isLoading={false}
          actionLoadingId={null}
          onToggleEnable={vi.fn()}
          onEdit={vi.fn()}
          onDelete={vi.fn()}
        />
      );

      expect(html).toContain("يوتيوب");
      expect(html).toContain("YouTube");
      expect(html).toContain("youtube");
      expect(html).toContain("VIDEO");
      expect(html).toContain("youtube.com|youtu.be");
      expect(html).toContain("نشطة");
      expect(html).toContain("تعطيل المنصة");
      expect(html).toContain("تعديل المنصة");
      expect(html).toContain("حذف المنصة");
    });

    it("renders empty and loading states", () => {
      const emptyHtml = renderToStaticMarkup(
        <PlatformsTable
          platforms={[]}
          isLoading={false}
          actionLoadingId={null}
          onToggleEnable={vi.fn()}
          onEdit={vi.fn()}
          onDelete={vi.fn()}
        />
      );
      expect(emptyHtml).toContain("لا توجد منصات مسجلة حالياً");

      const loadingHtml = renderToStaticMarkup(
        <PlatformsTable
          platforms={[]}
          isLoading={true}
          actionLoadingId={null}
          onToggleEnable={vi.fn()}
          onEdit={vi.fn()}
          onDelete={vi.fn()}
        />
      );
      expect(loadingHtml).toContain("جارٍ تحميل دليل المنصات...");
    });
  });

  describe("PlatformModal Component", () => {
    it("renders modal for adding, editing, and hidden states", () => {
      const addHtml = renderToStaticMarkup(
        <PlatformModal isOpen={true} platform={null} onClose={vi.fn()} onSaved={vi.fn()} />
      );
      expect(addHtml).toContain("إضافة منصة جديدة إلى الدليل");
      expect(addHtml).toContain("الاسم بالعربية *");
      expect(addHtml).toContain("إضافة المنصة");

      const editHtml = renderToStaticMarkup(
        <PlatformModal isOpen={true} platform={mockPlatform} onClose={vi.fn()} onSaved={vi.fn()} />
      );
      expect(editHtml).toContain("تعديل المنصة المعتمدة");
      expect(editHtml).toContain("حفظ التعديلات");

      const closedHtml = renderToStaticMarkup(
        <PlatformModal isOpen={false} platform={null} onClose={vi.fn()} onSaved={vi.fn()} />
      );
      expect(closedHtml).toBe("");
    });
  });

  describe("LinksModerationTable Component", () => {
    it("renders links moderation rows, empty, and loading states", () => {
      const html = renderToStaticMarkup(
        <LinksModerationTable
          links={[mockAdminLink]}
          isLoading={false}
          actionLoadingId={null}
          onUpdateLink={vi.fn()}
          page={1}
          totalPages={2}
          onPageChange={vi.fn()}
        />
      );
      expect(html).toContain("قناتي الرسمية");
      expect(html).toContain("@creator_sa");
      expect(html).toContain((88).toLocaleString("ar-SA"));
      expect(html).toContain("صفحة 1 من 2");

      const emptyHtml = renderToStaticMarkup(
        <LinksModerationTable
          links={[]}
          isLoading={false}
          actionLoadingId={null}
          onUpdateLink={vi.fn()}
          page={1}
          totalPages={1}
          onPageChange={vi.fn()}
        />
      );
      expect(emptyHtml).toContain("لا توجد روابط مطابقة لمعايير البحث");

      const loadingHtml = renderToStaticMarkup(
        <LinksModerationTable
          links={[]}
          isLoading={true}
          actionLoadingId={null}
          onUpdateLink={vi.fn()}
          page={1}
          totalPages={1}
          onPageChange={vi.fn()}
        />
      );
      expect(loadingHtml).toContain("جارٍ تحميل الروابط...");
    });
  });

  describe("AnalyticsDeviceCountryCards Component", () => {
    it("renders device/country breakdown cards and empty states", () => {
      const html = renderToStaticMarkup(
        <AnalyticsDeviceCountryCards
          deviceBreakdown={[
            { device: "MOBILE", count: 850, percentage: 70.8 },
            { device: "DESKTOP", count: 350, percentage: 29.2 },
          ]}
          countryBreakdown={[
            { country: "SA", count: 900, percentage: 75.0 },
            { country: "AE", count: 300, percentage: 25.0 },
          ]}
        />
      );
      expect(html).toContain("توزيع الأجهزة المستخدمة");
      expect(html).toContain("الهواتف الذكية");
      expect(html).toContain("SA");
      expect(html).toContain("75%");

      const emptyHtml = renderToStaticMarkup(
        <AnalyticsDeviceCountryCards deviceBreakdown={[]} countryBreakdown={[]} />
      );
      expect(emptyHtml).toContain("لا توجد بيانات أجهزة كافية");
      expect(emptyHtml).toContain("لا توجد بيانات جغرافية مسجلة");
    });
  });
});
