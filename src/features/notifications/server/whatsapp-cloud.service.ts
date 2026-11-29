export interface WhatsAppTemplatePayload {
  name: string;
  languageCode?: string;
  bodyParams?: string[];
}

export interface WhatsAppSendInput {
  to: string;
  text: string;
  template?: WhatsAppTemplatePayload;
}

export interface WhatsAppSendResult {
  sent: boolean;
  skipped?: boolean;
  reason?: string;
  messageId?: string;
}

/** Normalizes Saudi, GCC, and Egypt mobile numbers into E.164 digits without '+'. */
export function normalizeArabPhone(raw: string | null | undefined): string | null {
  if (!raw) return null;
  let digits = raw.replace(/[^\d]/g, "");
  if (!digits) return null;

  if (digits.startsWith("00")) {
    digits = digits.slice(2);
  }

  if (/^05\d{8}$/.test(digits)) {
    digits = `966${digits.slice(1)}`;
  } else if (/^5\d{8}$/.test(digits)) {
    digits = `966${digits}`;
  } else if (/^01[0125]\d{8}$/.test(digits)) {
    digits = `2${digits}`;
  } else if (/^0[1-9]\d{7,9}$/.test(digits)) {
    digits = `966${digits.slice(1)}`;
  }

  if (digits.length < 9 || digits.length > 15) {
    return null;
  }

  return digits;
}

/** Sends a WhatsApp text message via Meta Cloud API v21.0 with safe graceful fallback. */
export async function sendWhatsAppMessage(input: WhatsAppSendInput): Promise<WhatsAppSendResult> {
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID?.trim();
  const accessToken = process.env.WHATSAPP_ACCESS_TOKEN?.trim();

  if (!phoneNumberId || !accessToken) {
    return { sent: false, skipped: true, reason: "whatsapp_not_configured" };
  }

  const normalizedPhone = normalizeArabPhone(input.to);
  if (!normalizedPhone) {
    return { sent: false, skipped: true, reason: "invalid_phone" };
  }

  const text = input.text.trim();
  if (!text && !input.template?.name) {
    return { sent: false, skipped: true, reason: "empty_text" };
  }

  const messagePayload = input.template?.name
    ? {
        messaging_product: "whatsapp",
        to: normalizedPhone,
        type: "template",
        template: {
          name: input.template.name,
          language: { code: input.template.languageCode || "ar" },
          ...(input.template.bodyParams && input.template.bodyParams.length > 0
            ? {
                components: [
                  {
                    type: "body",
                    parameters: input.template.bodyParams.map((p) => ({ type: "text", text: p })),
                  },
                ],
              }
            : {}),
        },
      }
    : {
        messaging_product: "whatsapp",
        to: normalizedPhone,
        type: "text",
        text: { preview_url: false, body: text },
      };

  try {
    const response = await fetch(`https://graph.facebook.com/v21.0/${encodeURIComponent(phoneNumberId)}/messages`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(messagePayload),
    });

    if (!response.ok) {
      const errorText = await response.text().catch(() => "");
      console.error("WhatsApp Cloud API error:", response.status, errorText);
      return { sent: false, reason: `http_${response.status}` };
    }

    const payload = (await response.json().catch(() => ({}))) as {
      messages?: Array<{ id?: string }>;
    };

    return {
      sent: true,
      messageId: payload.messages?.[0]?.id,
    };
  } catch (err) {
    console.error("WhatsApp Cloud API dispatch failed:", err);
    return { sent: false, reason: "network_error" };
  }
}
