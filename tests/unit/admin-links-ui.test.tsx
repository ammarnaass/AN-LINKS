import { describe, it, expect, vi, beforeEach } from "vitest";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { AdminSidebar } from "@/features/admin/components/AdminSidebar";
import { AdminLinksContainer } from "@/features/admin/components/links/AdminLinksContainer";
import { PlatformsCatalogSubTab } from "@/features/admin/components/links/PlatformsCatalogSubTab";
import { LinksModerationSubTab } from "@/features/admin/components/links/LinksModerationSubTab";

vi.mock("next-auth/react", () => ({
  useSession: vi.fn(() => ({
    data: {
      user: {
        id: "admin-1",
        name: "مدير النظام",
        username: "admin",
        role: "ADMIN",
      },
    },
    status: "authenticated",
  })),
  signOut: vi.fn(),
}));

describe("Admin Links UI Components Suite", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("AdminSidebar Integration", () => {
    it("renders 'links' item in AdminSidebar with badge count", () => {
      const html = renderToStaticMarkup(
        <AdminSidebar
          activeTab="links"
          onTabChange={vi.fn()}
          linksCount={15}
          isCollapsed={false}
        />
      );

      expect(html).toContain("إدارة الروابط والمنصات");
      expect(html).toContain("15");
    });
  });

  describe("AdminLinksContainer", () => {
    it("renders sub-tabs navigation pills and default catalog sub-tab", () => {
      const html = renderToStaticMarkup(<AdminLinksContainer initialSubTab="platforms" />);

      expect(html).toContain("دليل المنصات");
      expect(html).toContain("الإشراف على الروابط ومراجعتها");
      expect(html).toContain("تحليلات المنصات");
      expect(html).toContain("دليل المنصات المعتمدة");
    });

    it("renders moderation sub-tab when initialized", () => {
      const html = renderToStaticMarkup(<AdminLinksContainer initialSubTab="moderation" />);

      expect(html).toContain("الإشراف على الروابط ومراجعتها");
      expect(html).toContain("جميع المنصات");
      expect(html).toContain("كل الحالات");
    });

    it("renders analytics sub-tab when initialized", () => {
      const html = renderToStaticMarkup(<AdminLinksContainer initialSubTab="analytics" />);

      expect(html).toContain("تحليلات المنصات");
      expect(html).toContain("تجميع بيانات التحليلات الفعلية");
    });

    it("applies active styling to the selected sub-tab navigation pill", () => {
      const platformsHtml = renderToStaticMarkup(<AdminLinksContainer initialSubTab="platforms" />);
      expect(platformsHtml).toContain("bg-primary-container text-on-primary-container shadow-md");
      expect(platformsHtml).toContain("دليل المنصات");

      const moderationHtml = renderToStaticMarkup(<AdminLinksContainer initialSubTab="moderation" />);
      expect(moderationHtml).toContain("bg-primary-container text-on-primary-container shadow-md");
      expect(moderationHtml).toContain("الإشراف على الروابط ومراجعتها");

      const analyticsHtml = renderToStaticMarkup(<AdminLinksContainer initialSubTab="analytics" />);
      expect(analyticsHtml).toContain("bg-primary-container text-on-primary-container shadow-md");
      expect(analyticsHtml).toContain("تحليلات المنصات");
    });

    it("renders LinksModerationSubTab search and filter controls accurately", () => {
      const html = renderToStaticMarkup(<LinksModerationSubTab />);

      expect(html).toContain("الإشراف على الروابط ومراجعتها");
      expect(html).toContain("ابحث بالعنوان، الرابط، أو صانع المحتوى...");
      expect(html).toContain("جميع المنصات");
      expect(html).toContain("كل الحالات");
      expect(html).toContain("نشطة فقط");
      expect(html).toContain("معطلة");
      expect(html).toContain("مثبتة");
      expect(html).toContain("مؤرشفة");
      expect(html).toContain("تحديث");
    });

    it("renders PlatformsCatalogSubTab action bar with Add Platform button", () => {
      const html = renderToStaticMarkup(<PlatformsCatalogSubTab />);

      expect(html).toContain("دليل المنصات المعتمدة");
      expect(html).toContain("إضافة منصة جديدة");
      expect(html).toContain("تحديث");
    });
  });
});
