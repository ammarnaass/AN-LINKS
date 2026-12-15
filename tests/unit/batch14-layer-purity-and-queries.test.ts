import { describe, it, expect, vi, beforeEach } from "vitest";
import fs from "node:fs";
import path from "node:path";

const { mockPrisma } = vi.hoisted(() => ({
  mockPrisma: {
    currencyConfig: { findMany: vi.fn() },
    report: { findMany: vi.fn() },
    systemNotification: { findMany: vi.fn() },
  },
}));

vi.mock("@/shared/db", () => ({ prisma: mockPrisma }));

import { fetchCurrencyRatesRows } from "@/shared/server";
import { snapshotToCardDto } from "@/features/admin/utils/nfc-snapshot.mapper";
import { getAdminReports } from "@/features/admin/server/admin.service";
import { getAllAdminNotifications } from "@/features/notifications/server/notification.service";

const ROOT = process.cwd();

describe("Batch 14: Layer Purity, Unified Currency Reader & Bounded Queries", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("enforces zero reverse imports from non-UI layers into ../components or ../hooks", () => {
    const featuresDir = path.join(ROOT, "src/features");
    const nonUiDirs = ["hooks", "services", "utils", "validators", "types", "server"];
    const componentViolations: string[] = [];
    const hookViolations: string[] = [];

    for (const feat of fs.readdirSync(featuresDir)) {
      for (const layer of nonUiDirs) {
        const layerPath = path.join(featuresDir, feat, layer);
        if (!fs.existsSync(layerPath) || !fs.statSync(layerPath).isDirectory()) continue;

        const walk = (dir: string) => {
          for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
            const full = path.join(dir, entry.name);
            if (entry.isDirectory()) walk(full);
            else if (/\.(ts|tsx)$/.test(entry.name)) {
              const content = fs.readFileSync(full, "utf8");
              if (/from\s+["'](?:\.\.\/)+components(?:\/|["'])/.test(content)) {
                componentViolations.push(path.relative(ROOT, full));
              }
              if (layer !== "hooks" && /from\s+["'](?:\.\.\/)+hooks(?:\/|["'])/.test(content)) {
                hookViolations.push(path.relative(ROOT, full));
              }
            }
          }
        };
        walk(layerPath);
      }
    }

    expect(componentViolations).toEqual([]);
    expect(hookViolations).toEqual([]);
  });

  it("enforces zero direct components/context -> services imports and *.client.ts naming inside services/", () => {
    const featuresDir = path.join(ROOT, "src/features");
    const uiServiceViolations: string[] = [];
    const nonClientServiceFiles: string[] = [];

    for (const feat of fs.readdirSync(featuresDir)) {
      for (const layer of ["components", "context"]) {
        const layerPath = path.join(featuresDir, feat, layer);
        if (!fs.existsSync(layerPath) || !fs.statSync(layerPath).isDirectory()) continue;
        const walkUi = (dir: string) => {
          for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
            const full = path.join(dir, entry.name);
            if (entry.isDirectory()) walkUi(full);
            else if (/\.(ts|tsx)$/.test(entry.name)) {
              const content = fs.readFileSync(full, "utf8");
              if (/from\s+["'](?:\.\.\/)+services(?:\/|["'])/.test(content)) {
                uiServiceViolations.push(path.relative(ROOT, full));
              }
            }
          }
        };
        walkUi(layerPath);
      }

      const servicesPath = path.join(featuresDir, feat, "services");
      if (fs.existsSync(servicesPath) && fs.statSync(servicesPath).isDirectory()) {
        for (const entry of fs.readdirSync(servicesPath, { withFileTypes: true })) {
          if (entry.isFile() && !entry.name.endsWith(".client.ts")) {
            nonClientServiceFiles.push(path.relative(ROOT, path.join(servicesPath, entry.name)));
          }
        }
      }
    }

    expect(uiServiceViolations).toEqual([]);
    expect(nonClientServiceFiles).toEqual([]);
  });

  it("enforces pure utils/validators with zero ../services or react imports", () => {
    const featuresDir = path.join(ROOT, "src/features");
    const utilLeaks: string[] = [];

    for (const feat of fs.readdirSync(featuresDir)) {
      for (const layer of ["utils", "validators"]) {
        const layerPath = path.join(featuresDir, feat, layer);
        if (!fs.existsSync(layerPath) || !fs.statSync(layerPath).isDirectory()) continue;
        const walkUtil = (dir: string) => {
          for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
            const full = path.join(dir, entry.name);
            if (entry.isDirectory()) walkUtil(full);
            else if (/\.(ts|tsx)$/.test(entry.name)) {
              const content = fs.readFileSync(full, "utf8");
              if (
                /from\s+["'](?:\.\.\/)+services(?:\/|["'])/.test(content) ||
                /from\s+["']react["']/.test(content)
              ) {
                utilLeaks.push(path.relative(ROOT, full));
              }
            }
          }
        };
        walkUtil(layerPath);
      }
    }

    expect(utilLeaks).toEqual([]);
  });

  it("fetches active or all currency rate rows via fetchCurrencyRatesRows with safe fallback", async () => {
    mockPrisma.currencyConfig.findMany.mockResolvedValueOnce([
      { code: "SAR", exchangeRateToUSD: 3.75 },
    ]);

    const active = await fetchCurrencyRatesRows({ activeOnly: true });
    expect(active).toEqual([{ code: "SAR", exchangeRateToUSD: 3.75 }]);
    expect(mockPrisma.currencyConfig.findMany).toHaveBeenCalledWith({
      where: { isActive: true },
      select: { code: true, exchangeRateToUSD: true },
    });

    mockPrisma.currencyConfig.findMany.mockRejectedValueOnce(new Error("db offline"));
    const fallback = await fetchCurrencyRatesRows();
    expect(fallback).toEqual([]);
  });

  it("maps NfcDesignSnapshot to NfcCardConfigDTO cleanly via snapshotToCardDto", () => {
    const dto = snapshotToCardDto({
      cardCode: "NFC-101",
      nfcTapUrl: "https://anlinks.sa/t/NFC-101",
      qrScanUrl: "https://anlinks.sa/q/NFC-101",
      username: "ammar",
      avatarUrl: null,
      cardTitle: "Ammar",
      cardSubtitle: "Creator",
      material: "matte_black",
      orientation: "horizontal",
      accentColor: "#4edea3",
      customBgColor: "#111111",
      customTextColor: "#ffffff",
      cardShape: "rounded",
      cardPattern: "glow",
      showAvatar: true,
      showNfcIcon: true,
      showQrOnBack: true,
      showBarcodeOnBack: false,
      qrForeground: "#000000",
      qrBackground: "#ffffff",
      barcodeValue: "AN-AMMAR",
    });

    expect(dto.id).toBe("NFC-101");
    expect(dto.targetMode).toBe("BIO_PAGE");
    expect(dto.tapCount).toBe(0);
    expect(dto.qrSvgMarkup).toBe("");
  });

  it("bounds getAdminReports and getAllAdminNotifications with clamped take limits", async () => {
    mockPrisma.report.findMany.mockResolvedValueOnce([]);
    mockPrisma.systemNotification.findMany.mockResolvedValueOnce([]);

    await getAdminReports("PENDING", 9999);
    await getAllAdminNotifications(0);

    expect(mockPrisma.report.findMany).toHaveBeenCalledWith({
      where: { status: "PENDING" },
      orderBy: { createdAt: "desc" },
      take: 500,
    });
    expect(mockPrisma.systemNotification.findMany).toHaveBeenCalledWith({
      orderBy: [{ priority: "desc" }, { createdAt: "desc" }],
      take: 1,
    });
  });
});
