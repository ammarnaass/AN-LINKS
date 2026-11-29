import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { aggregateDeviceBreakdown } from "@/features/analytics/services/analytics-breakdown.service";
import { sendWhatsAppMessage } from "@/features/notifications/server/whatsapp-cloud.service";

describe("Phase 11 Task 2: Real Device Breakdown & WhatsApp Cloud Templates", () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    vi.restoreAllMocks();
    process.env = { ...originalEnv };
  });

  afterEach(() => {
    process.env = originalEnv;
  });

  it("computes real device percentages from LinkClick device values and returns empty array when no clicks", () => {
    expect(aggregateDeviceBreakdown([])).toEqual([]);

    const result = aggregateDeviceBreakdown([
      { device: "Mobile" },
      { device: "Mobile" },
      { device: "Mobile" },
      { device: "Desktop" },
    ]);

    expect(result).toEqual([
      { name: "هواتف ذكية", percentage: 75, count: 3 },
      { name: "أجهزة مكتبية", percentage: 25, count: 1 },
    ]);
  });

  it("dispatches Meta Graph API v21.0 template payload when template is supplied", async () => {
    process.env.WHATSAPP_PHONE_NUMBER_ID = "987654321";
    process.env.WHATSAPP_ACCESS_TOKEN = "wa_token_live";

    const fetchMock = vi.fn().mockResolvedValueOnce({
      ok: true,
      json: async () => ({ messages: [{ id: "wamid.tpl_1" }] }),
    });
    vi.stubGlobal("fetch", fetchMock);

    const res = await sendWhatsAppMessage({
      to: "0551234567",
      text: "Fallback",
      template: {
        name: "order_confirmation_ar",
        languageCode: "ar",
        bodyParams: ["أحمد", "دورة التصميم"],
      },
    });

    expect(res).toEqual({ sent: true, messageId: "wamid.tpl_1" });
    const [, init] = fetchMock.mock.calls[0];
    const parsed = JSON.parse(init.body);
    expect(parsed).toMatchObject({
      messaging_product: "whatsapp",
      to: "966551234567",
      type: "template",
      template: {
        name: "order_confirmation_ar",
        language: { code: "ar" },
        components: [
          {
            type: "body",
            parameters: [
              { type: "text", text: "أحمد" },
              { type: "text", text: "دورة التصميم" },
            ],
          },
        ],
      },
    });
  });
});
