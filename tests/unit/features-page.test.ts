import { describe, it, expect } from "vitest";
import { DETAILED_FEATURES } from "@/features/landing";

describe("Features Deep Dive Page", () => {
  it("should contain all Stitch _10 feature modules", () => {
    expect(DETAILED_FEATURES.length).toBeGreaterThanOrEqual(6);
    const linkSentinel = DETAILED_FEATURES.find((f) => f.id === "link-sentinel");
    expect(linkSentinel).toBeDefined();
    expect(linkSentinel?.title).toContain("فاحص الروابط");
  });
});
