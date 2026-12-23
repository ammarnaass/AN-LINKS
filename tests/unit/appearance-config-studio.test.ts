import { describe, expect, it } from "vitest";
import {
  DEFAULT_APPEARANCE_CONFIG,
  mergeAppearanceConfig,
  resolveAppearanceConfig,
  validateAppearanceConfigPatch,
} from "@/shared/utils/appearance-config.schema";
import {
  computeAppearanceStyles,
  hexToRgba,
} from "@/shared/utils/appearance-styles.resolver";

describe("Full-Page Appearance Studio Schema & Style Resolver", () => {
  it("falls back to safe defaults for null or malformed configs", () => {
    expect(resolveAppearanceConfig(null)).toEqual(DEFAULT_APPEARANCE_CONFIG);
    expect(resolveAppearanceConfig("bad")).toEqual(DEFAULT_APPEARANCE_CONFIG);
    expect(resolveAppearanceConfig({ bgBlur: 999 })).toEqual(DEFAULT_APPEARANCE_CONFIG);
  });

  it("merges partial patches and normalizes sectionOrder without losing sections", () => {
    const merged = mergeAppearanceConfig(null, {
      frameMaxWidth: 560,
      bgPattern: "dots",
      sectionOrder: ["store", "links", "store"],
    });
    expect(merged.frameMaxWidth).toBe(560);
    expect(merged.bgPattern).toBe("dots");
    expect(merged.sectionOrder).toEqual(["store", "links", "booking", "newsletter", "socials"]);
  });

  it("rejects invalid hex colors and unsafe banner URLs while allowing valid HTTPS patches", () => {
    expect(validateAppearanceConfigPatch({ overlayColor: "not-a-hex" }).valid).toBe(false);
    expect(validateAppearanceConfigPatch({ coverBannerUrl: "javascript:alert(1)" }).valid).toBe(false);

    const valid = validateAppearanceConfigPatch({
      coverBannerUrl: "https://example.com/banner.jpg",
      frameRadius: "3xl",
      ambientGlowColor: "#4edea3",
    });
    expect(valid.valid).toBe(true);
    if (valid.valid) {
      expect(valid.value?.coverBannerUrl).toBe("https://example.com/banner.jpg");
      expect(valid.value?.frameRadius).toBe("3xl");
    }
  });

  it("computes CSS filters, frame glass styles, pattern overlays, and ambient glow toggle", () => {
    const cfg = mergeAppearanceConfig(null, {
      bgBlur: 8,
      bgBrightness: 85,
      bgPattern: "grid",
      overlayColor: "#0f172a",
      ambientGlowEnabled: false,
      frameMaxWidth: 520,
      frameBackdropBlur: "lg",
      frameBgColor: "#0f172a",
      frameBgOpacity: 60,
      buttonHoverEffect: "glow",
    });

    const styles = computeAppearanceStyles(cfg, "#4edea3", 50, true);
    expect(styles.bgFilterStyle?.filter).toBe("blur(8px) brightness(85%)");
    expect(styles.bgPatternStyle?.backgroundImage).toContain("linear-gradient");
    expect(styles.overlayStyle?.backgroundColor).toBe("rgba(15, 23, 42, 0.50)");
    expect(styles.ambientGlowColor).toBeNull();
    expect(styles.frameStyle.maxWidth).toBe("520px");
    expect(styles.frameStyle.backdropFilter).toBe("blur(24px)");
    expect(styles.frameStyle.backgroundColor).toBe("rgba(15, 23, 42, 0.60)");
    expect(styles.buttonHoverClass).toContain("hover:shadow-");
  });

  it("converts 3-digit and 6-digit hex colors to rgba safely", () => {
    expect(hexToRgba("#fff", 50)).toBe("rgba(255, 255, 255, 0.50)");
    expect(hexToRgba("#4edea3", 25)).toBe("rgba(78, 222, 163, 0.25)");
  });
});
