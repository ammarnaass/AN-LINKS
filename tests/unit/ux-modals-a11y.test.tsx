import { describe, it, expect, vi, beforeEach } from "vitest";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { QrShareModal } from "@/features/bio/components/QrShareModal";
import { ReportModal } from "@/features/bio/components/ReportModal";
import { FaqSection } from "@/features/landing/components/FaqSection";
import { PricingFaq } from "@/features/landing/components/PricingFaq";
import { ProfileActionBar } from "@/features/bio/components/profile/ProfileBars";
import NotFound from "@/app/not-found";
import { I18nProvider } from "@/shared/i18n";

describe("Task 4: Modals, FAQ Accordions, ProfileActionBar, and 404 Accessibility & Theme", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("QrShareModal renders dialog role, aria-modal, aria-labelledby, and handles Escape key", async () => {
    const onClose = vi.fn();
    const html = renderToStaticMarkup(
      <I18nProvider initialLocale="ar">
        <QrShareModal isOpen={true} onClose={onClose} username="sara" displayName="سارة" />
      </I18nProvider>
    );

    expect(html).toContain('role="dialog"');
    expect(html).toContain('aria-modal="true"');
    expect(html).toContain('aria-labelledby="qr-share-modal-title"');
    expect(html).toContain('id="qr-share-modal-title"');

    const mod = (await import("@/features/bio/utils/modal-a11y")) as any;
    const bioMod = (await import("@/features/bio")) as any;
    expect(typeof mod.createEscapeKeyListener).toBe("function");
    expect(bioMod.createEscapeKeyListener).toBe(mod.createEscapeKeyListener);
    const handler = mod.createEscapeKeyListener(onClose);
    handler({ key: "Enter" } as KeyboardEvent);
    expect(onClose).not.toHaveBeenCalled();
    handler({ key: "Escape" } as KeyboardEvent);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("ReportModal renders dialog role, aria-modal, aria-labelledby, and handles Escape key", async () => {
    const onClose = vi.fn();
    const html = renderToStaticMarkup(
      <I18nProvider initialLocale="ar">
        <ReportModal isOpen={true} onClose={onClose} username="sara" />
      </I18nProvider>
    );

    expect(html).toContain('role="dialog"');
    expect(html).toContain('aria-modal="true"');
    expect(html).toContain('aria-labelledby="report-modal-title"');
    expect(html).toContain('id="report-modal-title"');
    expect(html).toContain('aria-label=');

    const mod = (await import("@/features/bio/utils/modal-a11y")) as any;
    expect(typeof mod.createEscapeKeyListener).toBe("function");
    const handler = mod.createEscapeKeyListener(onClose);
    handler({ key: "Escape" } as KeyboardEvent);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("FaqSection and PricingFaq include aria-expanded and aria-controls on accordion triggers", () => {
    const faqHtml = renderToStaticMarkup(
      <I18nProvider initialLocale="ar">
        <FaqSection />
      </I18nProvider>
    );
    expect(faqHtml).toContain('aria-expanded="false"');
    expect(faqHtml).toContain('aria-controls=');

    const pricingFaqHtml = renderToStaticMarkup(<PricingFaq />);
    expect(pricingFaqHtml).toContain('aria-expanded="true"');
    expect(pricingFaqHtml).toContain('aria-expanded="false"');
    expect(pricingFaqHtml).toContain('aria-controls=');
  });

  it("ProfileActionBar distinguishes QR modal trigger vs Web Share / clipboard action", async () => {
    const onOpenQr = vi.fn();
    const html = renderToStaticMarkup(
      <I18nProvider initialLocale="ar">
        <ProfileActionBar username="ammar" displayName="عمار" onOpenQr={onOpenQr} />
      </I18nProvider>
    );

    expect(html).toContain('aria-label="عرض رمز QR"');
    expect(html).toContain('aria-label="مشاركة الصفحة"');

    const mod = (await import("@/features/bio/components/profile/ProfileBars")) as any;
    expect(typeof mod.shareBioProfile).toBe("function");

    const nativeShare = vi.fn().mockResolvedValue(undefined);
    const resNative = await mod.shareBioProfile({
      url: "https://anlinks.dev/ammar",
      title: "عمار",
      navigatorObj: { share: nativeShare },
    });
    expect(nativeShare).toHaveBeenCalledWith({
      title: "عمار",
      url: "https://anlinks.dev/ammar",
    });
    expect(resNative).toBe("shared");
    expect(onOpenQr).not.toHaveBeenCalled();

    const writeText = vi.fn().mockResolvedValue(undefined);
    const resCopy = await mod.shareBioProfile({
      url: "https://anlinks.dev/ammar",
      title: "عمار",
      navigatorObj: { clipboard: { writeText } },
    });
    expect(writeText).toHaveBeenCalledWith("https://anlinks.dev/ammar");
    expect(resCopy).toBe("copied");
  });

  it("NotFound uses dark-first semantic theme tokens instead of light-only hardcoded colors", () => {
    const arHtml = renderToStaticMarkup(
      <I18nProvider initialLocale="ar">
        <NotFound />
      </I18nProvider>
    );
    expect(arHtml).toContain("bg-surface");
    expect(arHtml).toContain("bg-surface-container");
    expect(arHtml).toContain("text-on-surface");
    expect(arHtml).toContain("text-on-surface-variant");
    expect(arHtml).not.toContain("bg-gray-50");
    expect(arHtml).not.toContain("bg-white");
    expect(arHtml).not.toContain("text-gray-900");

    const enHtml = renderToStaticMarkup(
      <I18nProvider initialLocale="en">
        <NotFound />
      </I18nProvider>
    );
    expect(enHtml).toContain('dir="ltr"');
    expect(enHtml).toContain("Page Not Found");
  });
});
