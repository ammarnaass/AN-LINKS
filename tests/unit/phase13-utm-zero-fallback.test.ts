import { describe, it, expect } from "vitest";
import { aggregateAnalyticsBreakdowns } from "@/features/analytics/services/analytics-breakdown.service";

describe("Phase 13 Task 4: Zero-Fallback Analytics Mode", () => {
  it("returns empty arrays for sources, countries, devices, and utmClicks when includeFallback is false", async () => {
    const result = await aggregateAnalyticsBreakdowns([], new Date(), {
      includeFallback: false,
    });

    expect(result).toEqual({
      trafficSources: [],
      countries: [],
      devices: [],
      utmClicks: [],
    });
  });
});
