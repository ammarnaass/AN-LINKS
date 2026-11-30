import { describe, it, expect } from "vitest";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { DashboardSummaryStrip } from "@/features/dashboard/components/DashboardSummaryStrip";

describe("Dashboard Summary Strip Suite (Replaces Newsletter Dashboard Card)", () => {
  it("renders real executive KPI links without hardcoded percentage mocks", () => {
    const html = renderToStaticMarkup(<DashboardSummaryStrip />);

    expect(html).toContain("صافي المبيعات (30 يوم)");
    expect(html).toContain("مواعيد قادمة");
    expect(html).toContain("مشتركو النشرة");
    expect(html).toContain("الأتمتة والذكاء");
    expect(html).toContain('href="/dashboard/newsletter"');
    expect(html).toContain('href="/dashboard/orders"');
    expect(html).not.toContain("100%");
    expect(html).not.toContain("جاهزية");
  });
});
