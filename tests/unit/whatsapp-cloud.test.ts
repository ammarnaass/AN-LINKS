import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  normalizeArabPhone,
  sendWhatsAppMessage,
} from "@/features/notifications/server/whatsapp-cloud.service";

describe("Task 4: WhatsApp Business Cloud API Integration", () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    vi.restoreAllMocks();
    process.env = { ...originalEnv };
  });

  afterEach(() => {
    process.env = originalEnv;
  });

  it("normalizes GCC/Arab local mobile numbers cleanly into international format", () => {
    expect(normalizeArabPhone("0551234567")).toBe("966551234567");
    expect(normalizeArabPhone("+966 55 123 4567")).toBe("966551234567");
    expect(normalizeArabPhone("00971501234567")).toBe("971501234567");
    expect(normalizeArabPhone("01012345678")).toBe("201012345678");
    expect(normalizeArabPhone("123")).toBeNull();
  });

  it("skips sending cleanly when Meta WhatsApp credentials are not configured", async () => {
    delete process.env.WHATSAPP_PHONE_NUMBER_ID;
    delete process.env.WHATSAPP_ACCESS_TOKEN;

    const result = await sendWhatsAppMessage({
      to: "0551234567",
      text: "تم تأكيد حجزك بنجاح!",
    });

    expect(result).toEqual({
      sent: false,
      skipped: true,
      reason: "whatsapp_not_configured",
    });
  });

  it("dispatches POST request to Meta Graph API v21.0 when configured", async () => {
    process.env.WHATSAPP_PHONE_NUMBER_ID = "1234567890";
    process.env.WHATSAPP_ACCESS_TOKEN = "meta_secret_token";

    const fetchMock = vi.fn().mockResolvedValueOnce({
      ok: true,
      json: async () => ({ messages: [{ id: "wamid.abc123" }] }),
    });
    vi.stubGlobal("fetch", fetchMock);

    const result = await sendWhatsAppMessage({
      to: "+966 55 123 4567",
      text: "مرحباً! إليك رابط تحميل طلبك الرقمي.",
    });

    expect(result).toEqual({
      sent: true,
      messageId: "wamid.abc123",
    });
    expect(fetchMock).toHaveBeenCalledWith(
      "https://graph.facebook.com/v21.0/1234567890/messages",
      expect.objectContaining({
        method: "POST",
        headers: expect.objectContaining({
          Authorization: "Bearer meta_secret_token",
          "Content-Type": "application/json",
        }),
      })
    );
  });
});
