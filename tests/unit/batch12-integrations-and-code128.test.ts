import { describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { ZAPIER_WEBHOOK_SAMPLES } from "@/features/integrations";
import { generateCode128Svg } from "@/features/nfc-card";
import { GET as zapierSampleGet } from "@/app/api/webhooks/zapier/sample/route";

describe("Batch 12: Integrations & Code128 SVG Hardening", () => {
  it("exposes valid Zapier sample payloads and serves single/all events via /api/webhooks/zapier/sample", async () => {
    const keys = Object.keys(ZAPIER_WEBHOOK_SAMPLES);
    expect(keys).toEqual(
      expect.arrayContaining([
        "order.completed",
        "booking.confirmed",
        "subscriber.created",
        "payout.transferred",
      ])
    );

    for (const key of keys) {
      expect(ZAPIER_WEBHOOK_SAMPLES[key].event).toBe(key);
    }

    const singleRes = await zapierSampleGet(
      new NextRequest("http://localhost:3000/api/webhooks/zapier/sample?event=order.completed")
    );
    expect(singleRes.status).toBe(200);
    const singleJson = await singleRes.json();
    expect(singleJson.success).toBe(true);
    expect(singleJson.sample.event).toBe("order.completed");

    const invalidRes = await zapierSampleGet(
      new NextRequest("http://localhost:3000/api/webhooks/zapier/sample?event=unknown.event")
    );
    expect(invalidRes.status).toBe(404);
  });

  it("neutralizes SVG attribute quotes/tags and non-hex color injections in generateCode128Svg", () => {
    const svg = generateCode128Svg('ABC"><script>alert(1)</script>', {
      fgColor: 'red" onload="alert(1)',
      bgColor: "javascript:alert(1)",
    });

    expect(svg).toContain('fill="#0f172a"');
    expect(svg).toContain('fill="#ffffff"');
    expect(svg).not.toContain('fgColor="red');
    expect(svg).not.toContain("<script>");
    expect(svg).toContain("&quot;");
    expect(svg).toContain("&lt;script&gt;");
  });
});

