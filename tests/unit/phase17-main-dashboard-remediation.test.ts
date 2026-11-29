import { describe, it, expect, vi, beforeEach } from "vitest";
import { resolvePlatformIdFromInput } from "@/features/links/server/platform-lookup.helper";
import { reorderLinkById } from "@/features/links/validators/link.validator";
import { getDashboardSummaryData } from "@/features/dashboard/server/dashboard-summary.service";
import { getPlanStorageKey } from "@/features/dashboard/hooks/useDashboardPlan";

describe("Phase 17: Platform FK Resolution & Filtered Reorder Integrity", () => {
  it("resolves platform slug or id to real Platform.id without FK crashes", async () => {
    const mockDb = {
      platform: {
        findFirst: vi
          .fn()
          .mockResolvedValueOnce({ id: "cuid_yt_123" })
          .mockResolvedValueOnce(null),
      },
    };

    const foundId = await resolvePlatformIdFromInput("youtube", mockDb as any);
    expect(foundId).toBe("cuid_yt_123");
    expect(mockDb.platform.findFirst).toHaveBeenCalledWith({
      where: { OR: [{ id: "youtube" }, { slug: "youtube" }] },
      select: { id: true },
    });

    const missing = await resolvePlatformIdFromInput("unknown-slug", mockDb as any);
    expect(missing).toBeNull();

    const empty = await resolvePlatformIdFromInput(null, mockDb as any);
    expect(empty).toBeNull();
  });

  it("reorders filtered links accurately by link ID inside the full links list", () => {
    const allLinks = [
      { id: "a", title: "Active 1", isActive: true, position: 0 },
      { id: "d", title: "Draft", isActive: false, position: 1 },
      { id: "b", title: "Active 2", isActive: true, position: 2 },
    ];

    // Moving "b" up within the visible active subset ["a", "b"] should move "b" before "a"
    const updated = reorderLinkById(allLinks, "b", "up", ["a", "b"]);
    expect(updated.map((l) => l.id)).toEqual(["b", "d", "a"]);
    expect(updated.map((l) => l.position)).toEqual([0, 1, 2]);
  });
});

describe("Phase 17: Dashboard Summary Aggregator & Cache Isolation", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns zero-mock aggregated dashboard metrics without fetching PII lists", async () => {
    const mockDb = {
      creatorSubscriber: { count: vi.fn().mockResolvedValue(42) },
      appointmentBooking: {
        count: vi.fn().mockResolvedValue(3),
        findFirst: vi.fn().mockResolvedValue({
          clientName: "سارة أحمد",
          startTime: new Date("2026-12-01T14:00:00Z"),
        }),
      },
      consultationService: { count: vi.fn().mockResolvedValue(2) },
      digitalOrder: {
        aggregate: vi.fn().mockResolvedValue({
          _sum: { creatorNetAmount: 1850, amount: 2000 },
          _count: { _all: 9 },
        }),
      },
      profile: { findUnique: vi.fn().mockResolvedValue({ aiPreferences: { totalGenerations: 0 } }) },
      creatorWebhookEndpoint: { count: vi.fn().mockResolvedValue(1) },
    };

    const summary = await getDashboardSummaryData("user-1", mockDb as any);

    expect(summary.activeSubscribers).toBe(42);
    expect(summary.upcomingBookings).toBe(3);
    expect(summary.activeServicesCount).toBe(2);
    expect(summary.nextClientName).toBe("سارة أحمد");
    expect(summary.netRevenue30d).toBe(1850);
    expect(summary.paidOrdersCount).toBe(9);
    // Strict Zero-Mock: must return 0 when DB has 0 AI logs (never hardcoded 12)
    expect(summary.aiGenerations).toBe(0);
    expect(summary.webhookConfigured).toBe(true);
  });

  it("scopes dashboard plan localStorage cache key by userId", () => {
    expect(getPlanStorageKey("user-A")).not.toBe(getPlanStorageKey("user-B"));
    expect(getPlanStorageKey(undefined)).toBe("an_dashboard_plan_cache_guest");
  });
});
