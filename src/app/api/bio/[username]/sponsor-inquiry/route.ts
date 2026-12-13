import { NextRequest, NextResponse } from "next/server";
import { enforceRateLimitAsync } from "@/shared/lib/rate-limiter";
import { findActiveCreatorIdForInquiry, upsertAudienceCustomer } from "@/features/crm/server";
import { enqueueWebhookEvent } from "@/features/webhooks/server";
import { resolveApiLocale } from "@/shared/i18n/utils/public-html-locale";
import { getPublicApiCopy } from "@/shared/i18n/utils/public-api-i18n";

interface RouteParams {
  params: Promise<{ username: string }>;
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(request: NextRequest, { params }: RouteParams) {
  try {
    const limited = await enforceRateLimitAsync(request, "sponsor_inquiry", {
      maxAttempts: 10,
      windowMs: 15 * 60 * 1000,
    });
    if (limited) return limited;

    const { username } = await params;
    const body = await request.json().catch(() => ({}));
    const t = getPublicApiCopy(resolveApiLocale(request));
    const brandName = typeof body.brandName === "string" ? body.brandName.trim() : "";
    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    const budget = typeof body.budget === "string" ? body.budget.trim() : "";
    const message = typeof body.message === "string" ? body.message.trim() : "";

    if (!brandName || !email || !EMAIL_REGEX.test(email) || message.length < 5) {
      return NextResponse.json(
        { success: false, error: t.sponsorFieldsReq },
        { status: 400 }
      );
    }

    const creatorId = await findActiveCreatorIdForInquiry(username);

    if (!creatorId) {
      return NextResponse.json({ success: false, error: t.accountUnavailable }, { status: 404 });
    }

    await upsertAudienceCustomer({
      creatorId,
      email,
      name: brandName,
      tag: "راعي-تجاري",
    });

    void enqueueWebhookEvent({
      creatorId,
      event: "lead.collected",
      payload: {
        source: "media_kit_sponsor",
        brandName,
        email,
        budget,
        message,
      },
    }).catch(() => {});

    return NextResponse.json({
      success: true,
      message: t.sponsorSentOk,
    });
  } catch (error) {
    console.error("Sponsor inquiry error:", error);
    return NextResponse.json({ success: false, error: getPublicApiCopy(resolveApiLocale(request)).sponsorSendErr }, { status: 500 });
  }
}
