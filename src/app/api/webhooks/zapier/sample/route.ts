import { NextRequest, NextResponse } from "next/server";
import { ZAPIER_WEBHOOK_SAMPLES } from "@/features/integrations/constants/zapier-samples";
import { resolveApiLocale } from "@/shared/i18n/utils/public-html-locale";
import { getAuthApiCopy } from "@/shared/i18n/utils/auth-api-i18n";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const event = searchParams.get("event");

  if (event) {
    const sample = ZAPIER_WEBHOOK_SAMPLES[event];
    if (!sample) {
      return NextResponse.json(
        {
          success: false,
          error: getAuthApiCopy(resolveApiLocale(req)).zapierUnsupportedEvent,
          availableEvents: Object.keys(ZAPIER_WEBHOOK_SAMPLES),
        },
        { status: 404 }
      );
    }
    return NextResponse.json({ success: true, event, sample });
  }

  return NextResponse.json({
    success: true,
    platform: "AN LINKS Integrations Hub (Zapier / Make / n8n)",
    version: "2026.1",
    availableEvents: Object.keys(ZAPIER_WEBHOOK_SAMPLES),
    samples: ZAPIER_WEBHOOK_SAMPLES,
  });
}
