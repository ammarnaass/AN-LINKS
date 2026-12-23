import { describe, expect, it } from "vitest";
import { mergeAppearanceConfig } from "@/shared/utils/appearance-config.schema";
import {
  evaluateAppearanceContrast,
  getContrastRatio,
  pickAccessibleTextColor,
} from "@/shared/utils/appearance-contrast.utils";

describe("Appearance WCAG Contrast Utilities", () => {
  it("computes high contrast ratio for white vs slate-950 and passes clean palettes", () => {
    const ratio = getContrastRatio("#ffffff", "#0f172a");
    expect(ratio).toBeGreaterThan(15);

    const safe = mergeAppearanceConfig(null, {
      frameBgColor: "#0f172a",
      frameBgOpacity: 95,
      textPrimaryColor: "#ffffff",
      textSecondaryColor: "#cbd5e1",
    });
    expect(evaluateAppearanceContrast(safe, { isLightTheme: false })).toEqual([]);
  });

  it("flags low contrast on textPrimary, textSecondary, and buttonText with accessible suggestions", () => {
    const low = mergeAppearanceConfig(null, {
      frameBgColor: "#ffffff",
      frameBgOpacity: 100,
      textPrimaryColor: "#e2e8f0",
      textSecondaryColor: "#cbd5e1",
      buttonBgColor: "#fef08a",
      buttonTextColor: "#ffffff",
      displayNameSize: 18,
    });

    const issues = evaluateAppearanceContrast(low, { isLightTheme: true });
    expect(issues.map((i) => i.slot)).toEqual(["textPrimary", "textSecondary", "buttonText"]);
    for (const issue of issues) {
      expect(issue.ratio).toBeLessThan(issue.required);
      expect(issue.suggestedHex).toBe("#0f172a");
    }
    expect(pickAccessibleTextColor([15, 23, 42])).toBe("#ffffff");
  });
});
