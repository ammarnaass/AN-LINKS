import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { STITCH_THEMES, getThemeTokens } from "@/shared/ui/design-system";

describe("Stitch Design System Tokens", () => {
  it("should define Layan Dark Arabic Bento and Rawabet Luxury Light themes", () => {
    expect(STITCH_THEMES.layanDark).toBeDefined();
    expect(STITCH_THEMES.rawabetLight).toBeDefined();

    // Verify Layan Dark primary and background
    expect(STITCH_THEMES.layanDark.colors.primary).toBe("#4edea3");
    expect(STITCH_THEMES.layanDark.colors["primary-container"]).toBe("#10b981");
    expect(STITCH_THEMES.layanDark.colors.surface).toBe("#0f131c");
    expect(STITCH_THEMES.layanDark.colors["surface-container-high"]).toBe("#262a33");

    // Verify Rawabet Light tokens
    expect(STITCH_THEMES.rawabetLight.colors.surface).toBe("#faf8ff");
    expect(STITCH_THEMES.rawabetLight.colors.primary).toBe("#006948");
  });

  it("should resolve theme tokens with fallback to layanDark", () => {
    const defaultTokens = getThemeTokens();
    expect(defaultTokens.name).toBe("Layan Dark Arabic Bento");
    expect(defaultTokens.isDark).toBe(true);

    const lightTokens = getThemeTokens("rawabetLight");
    expect(lightTokens.name).toBe("Rawabet Luxury Light");
    expect(lightTokens.isDark).toBe(false);

    const fallbackTokens = getThemeTokens("non_existent_key");
    expect(fallbackTokens.name).toBe("Layan Dark Arabic Bento");
  });
});

describe("Arabic Fonts Configuration (next/font/google)", () => {
  const rootDir = process.cwd();
  const layoutSource = fs.readFileSync(path.join(rootDir, "src/app/layout.tsx"), "utf8");
  const tailwindSource = fs.readFileSync(path.join(rootDir, "tailwind.config.ts"), "utf8");
  const globalsSource = fs.readFileSync(path.join(rootDir, "src/app/globals.css"), "utf8");

  it("imports all 5 Arabic fonts from next/font/google in src/app/layout.tsx", () => {
    expect(layoutSource).toMatch(/from\s+["']next\/font\/google["']/);
    for (const fontImport of [
      "Cairo",
      "Tajawal",
      "IBM_Plex_Sans_Arabic",
      "Almarai",
      "Readex_Pro",
    ]) {
      expect(layoutSource).toContain(fontImport);
    }
  });

  it("declares and binds all 5 CSS variables matching tailwind.config.ts onto <html>", () => {
    const expectedVariables = [
      "--font-cairo",
      "--font-tajawal",
      "--font-plex",
      "--font-almarai",
      "--font-readex",
    ];

    for (const cssVar of expectedVariables) {
      expect(layoutSource).toContain(cssVar);
      expect(tailwindSource).toContain(`var(${cssVar})`);
    }

    const htmlOpenTagMatch = layoutSource.match(/<html[\s\S]*?>/);
    expect(htmlOpenTagMatch).not.toBeNull();
    const htmlTag = htmlOpenTagMatch?.[0] ?? "";
    expect(htmlTag).toContain(".variable");
    expect(layoutSource).toMatch(/cairo.*\.variable/);
    expect(layoutSource).toMatch(/tajawal.*\.variable/);
    expect(layoutSource).toMatch(/plex.*\.variable/);
    expect(layoutSource).toMatch(/almarai.*\.variable/);
    expect(layoutSource).toMatch(/readex.*\.variable/);
  });

  it("removes external Google Fonts <link> for Arabic text fonts and avoids hardcoded font overrides in globals.css", () => {
    expect(layoutSource).not.toMatch(/fonts\.googleapis\.com\/css2\?family=Cairo/);
    expect(layoutSource).not.toContain("IBM+Plex+Sans+Arabic");

    for (const cssVar of [
      "--font-cairo:",
      "--font-tajawal:",
      "--font-plex:",
      "--font-almarai:",
      "--font-readex:",
    ]) {
      expect(globalsSource).not.toContain(cssVar);
    }
  });
});

