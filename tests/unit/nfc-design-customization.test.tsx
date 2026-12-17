import { describe, it, expect, vi, beforeEach } from "vitest";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { NextRequest } from "next/server";

const { mockGetSession } = vi.hoisted(() => ({
  mockGetSession: vi.fn(),
}));

vi.mock("next-auth", () => ({
  getServerSession: mockGetSession,
}));

vi.mock("@/features/auth/server", () => ({
  authOptions: {},
}));

import { I18nProvider } from "@/shared/i18n";
import { NFC_CARD_MATERIALS, type NfcCardConfigDTO } from "@/features/nfc-card/types/nfc.types";
import {
  mergeNfcDesignConfig,
  resolveNfcDesignConfig,
  sanitizeNfcPhotoUrl,
} from "@/features/nfc-card/utils/nfc-design-config.schema";
import { resolveCardSurfaceTokens } from "@/features/nfc-card/utils/nfc-surface-style.utils";
import {
  solveCr80BackLayout,
  solveCr80FrontLayout,
} from "@/features/nfc-card/utils/nfc-layout-solver.utils";
import { buildNfcCardVectorSvg } from "@/features/nfc-card/utils/nfc-svg-builder.utils";
import { CardFrontFace } from "@/features/nfc-card/components/CardFrontFace";
import { CardBackFace } from "@/features/nfc-card/components/CardBackFace";
import { NfcDesignPanel } from "@/features/nfc-card/components/NfcDesignPanel";
import { GET as assetProxyGet } from "@/app/api/nfc-card/asset-data/route";

const baseCard: NfcCardConfigDTO = {
  id: "card-custom-1",
  cardCode: "an-ammar",
  nfcTapUrl: "https://anlinks.dev/nfc/an-ammar",
  qrScanUrl: "https://anlinks.dev/nfc/an-ammar?src=qr",
  username: "ammar",
  avatarUrl: "/uploads/avatar-profile.webp",
  isEnabled: true,
  cardTitle: "عمار",
  cardSubtitle: "مهندس برمجيات",
  material: "emerald_glass",
  orientation: "horizontal",
  accentColor: "#4edea3",
  customBgColor: "#111827",
  customTextColor: "#ffffff",
  cardShape: "rounded",
  cardPattern: "grid",
  showAvatar: true,
  showNfcIcon: true,
  showQrOnBack: true,
  showBarcodeOnBack: true,
  targetMode: "BIO_PAGE",
  customTargetUrl: "",
  vcardPhone: "",
  vcardEmail: "",
  vcardCompany: "",
  qrForeground: "#0f172a",
  qrBackground: "#ffffff",
  barcodeValue: "AN-AMMAR",
  tapCount: 0,
  qrScanCount: 0,
  lastTappedAt: null,
  qrSvgMarkup: "<svg viewBox='0 0 100 100'><rect width='100' height='100'/></svg>",
  qrPngDataUrl: "data:image/png;base64,mock",
};

describe("NFC Card Full Visual Customization Suite", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("1. hydrates legacy cards cleanly and sanitizes unsafe URLs / bounds", () => {
    const legacyCfg = resolveNfcDesignConfig(null, {
      material: "royal_gold",
      cardPattern: "chip",
    });
    expect(legacyCfg.frontBg.mode).toBe("preset");
    expect(legacyCfg.showChip).toBe(true);
    expect(legacyCfg.photoSize).toBe("md");
    expect(legacyCfg.showBrandLogo).toBe(true);

    expect(sanitizeNfcPhotoUrl("javascript:alert(1)")).toBeNull();
    expect(sanitizeNfcPhotoUrl("data:image/svg+xml,<svg/>")).toBeNull();
    expect(sanitizeNfcPhotoUrl("/uploads/../etc/passwd")).toBeNull();
    expect(sanitizeNfcPhotoUrl("/uploads/nfc-media-123.webp")).toBe("/uploads/nfc-media-123.webp");

    const merged = mergeNfcDesignConfig(legacyCfg, {
      patternOpacity: 250,
      frontBg: { mode: "gradient", color1: "#0f172a", color2: "#064e3b", angle: 720 },
      customPhotoUrl: "javascript:evil()",
      backPrompt: "  امسح البطاقة للتواصل الفوري  ",
    });
    expect(merged.patternOpacity).toBe(100);
    expect(merged.frontBg.angle).toBe(360);
    expect(merged.customPhotoUrl).toBeNull();
    expect(merged.backPrompt).toBe("امسح البطاقة للتواصل الفوري");
  });

  it("2. enforces CR80 300 DPI safe-area bounds without overlap on enlarged photos and QR codes", () => {
    const lgConfig = mergeNfcDesignConfig(null, {
      photoSize: "lg",
      photoPosition: "top",
      titleSize: "lg",
      qrSize: "lg",
    });

    const horizDims = { trimX: 0, trimY: 0, trimW: 1011, trimH: 638 };
    const frontH = solveCr80FrontLayout(baseCard, lgConfig, horizDims);
    expect(frontH.avatarY).toBeGreaterThanOrEqual(54);
    expect(frontH.titleY).toBeGreaterThan(frontH.avatarY + frontH.avatarSize);
    expect(frontH.subtitleY).toBeLessThan(frontH.footerY);

    const vertDims = { trimX: 0, trimY: 0, trimW: 638, trimH: 1011 };
    const backV = solveCr80BackLayout({ ...baseCard, orientation: "vertical" }, lgConfig, vertDims);
    expect(backV.qrY).toBeGreaterThanOrEqual(54);
    expect(backV.barcodeY).toBeGreaterThanOrEqual(backV.qrY + backV.qrBoxSize);
    expect(backV.barcodeY + 118).toBeLessThan(vertDims.trimH - 54);
  });

  it("3. renders customized gradients, enlarged logo fit, brand toggles, and custom back prompt across SVG & DOM", async () => {
    const customConfig = mergeNfcDesignConfig(null, {
      photoSource: "custom",
      customPhotoUrl: "/uploads/nfc-media-logo.webp",
      photoSize: "lg",
      photoShape: "circle",
      photoFit: "contain",
      photoPosition: "center",
      frontBg: { mode: "gradient", color1: "#0f172a", color2: "#1e1b4b", angle: 90 },
      backBg: { mode: "solid", color1: "#ffffff", color2: "#ffffff", angle: 0 },
      backTextColor: "#0f172a",
      patternOpacity: 40,
      fontFamily: "tajawal",
      titleSize: "lg",
      textAlign: "center",
      showBrandLogo: false,
      showCardDomain: false,
      qrSize: "lg",
      backPrompt: "قرّب الهاتف للمعاينة",
    });
    const customCard: NfcCardConfigDTO = {
      ...baseCard,
      designConfig: customConfig,
    };

    const tokens = resolveCardSurfaceTokens(customCard);
    expect(tokens.resolvedPhotoUrl).toBe("/uploads/nfc-media-logo.webp");
    expect(tokens.front.cssBackground).toContain("linear-gradient(90deg");
    expect(tokens.back.cssBackground).toBe("#ffffff");

    const svgFront = await buildNfcCardVectorSvg(customCard, "front", {
      includeBleed: false,
      includeCropMarks: false,
      embeddedAvatarDataUrl: "data:image/webp;base64,AAAA",
    });
    expect(svgFront).not.toContain("<foreignObject");
    expect(svgFront).not.toContain("AN LINKS");
    expect(svgFront).not.toContain("anlinks.dev/ammar");
    expect(svgFront).toContain('preserveAspectRatio="xMidYMid meet"');
    expect(svgFront).toContain('font-family="Tajawal, Cairo, Arial, sans-serif"');

    const svgBack = await buildNfcCardVectorSvg(customCard, "back", {
      includeBleed: false,
      includeCropMarks: false,
    });
    expect(svgBack).toContain("قرّب الهاتف للمعاينة");
    expect(svgBack).not.toContain("AN LINKS SMART NFC");

    const frontDom = renderToStaticMarkup(
      <I18nProvider initialLocale="en">
        <CardFrontFace card={customCard} material={NFC_CARD_MATERIALS[2]} />
      </I18nProvider>
    );
    expect(frontDom).toContain("/uploads/nfc-media-logo.webp");
    expect(frontDom).toContain("object-contain");
    expect(frontDom).toContain("76px");
    expect(frontDom).not.toContain("AN LINKS");

    const backDom = renderToStaticMarkup(
      <I18nProvider initialLocale="en">
        <CardBackFace
          card={customCard}
          material={NFC_CARD_MATERIALS[2]}
          qrMarkup="<svg></svg>"
          barcodeSvg="<svg></svg>"
        />
      </I18nProvider>
    );
    expect(backDom).toContain("118px");
    expect(backDom).toContain("قرّب الهاتف للمعاينة");

    const panelEn = renderToStaticMarkup(
      <I18nProvider initialLocale="en">
        <NfcDesignPanel
          card={{ ...customCard, cardTitle: "Ammar", cardSubtitle: "Software Engineer" }}
          onPatch={vi.fn()}
        />
      </I18nProvider>
    );
    expect(panelEn).toContain("Identity, Photo");
    expect(panelEn).toContain("Gradient");
    expect(panelEn).toContain("Pattern Intensity");
    expect(panelEn).not.toMatch(/[\u0600-\u06FF]/);
  });

  it("4. blocks unauthenticated and SSRF proxy requests on /api/nfc-card/asset-data", async () => {
    mockGetSession.mockResolvedValueOnce(null);
    const unauthRes = await assetProxyGet(
      new NextRequest("http://localhost:3000/api/nfc-card/asset-data?url=%2Fuploads%2Fa.webp")
    );
    expect(unauthRes.status).toBe(401);

    mockGetSession.mockResolvedValueOnce({ user: { id: "u1" } });
    const ssrfRes = await assetProxyGet(
      new NextRequest("http://localhost:3000/api/nfc-card/asset-data?url=http%3A%2F%2F169.254.169.254%2Flatest")
    );
    expect(ssrfRes.status).toBe(403);

    mockGetSession.mockResolvedValueOnce({ user: { id: "u1" } });
    const traversalRes = await assetProxyGet(
      new NextRequest("http://localhost:3000/api/nfc-card/asset-data?url=%2Fuploads%2F..%2F..%2F.env")
    );
    expect(traversalRes.status).toBe(403);
  });
});
