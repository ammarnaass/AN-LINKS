import { describe, it, expect } from "vitest";
import { getPlatformAnalyticsData } from "@/features/admin/server";
import * as adminDefaults from "@/features/admin/services/admin.defaults";

describe("Admin Real Analytics & Mock Purge (Task 5)", () => {
  it("1. should ensure fake statefulTransactions and DEFAULT_GATEWAYS are purged from admin.defaults", () => {
    expect("INITIAL_TRANSACTIONS" in adminDefaults).toBe(false);
    expect("statefulTransactions" in adminDefaults).toBe(false);
    expect("DEFAULT_GATEWAYS" in adminDefaults).toBe(false);
  });

  it("2. should calculate platform analytics from real database aggregations without trigonometric curves", async () => {
    const data = await getPlatformAnalyticsData();

    expect(data).toBeDefined();
    expect(data.totalUsers).toBeGreaterThanOrEqual(1);
    expect(data.totalPlatformClicks).toBeGreaterThanOrEqual(0);
    expect(data.totalPlatformViews).toBeGreaterThanOrEqual(0);

    expect(data.chartData).toHaveLength(14);
    for (const point of data.chartData) {
      expect(point).toHaveProperty("date");
      expect(point).toHaveProperty("clicks");
      expect(typeof point.clicks).toBe("number");
    }
  });
});
