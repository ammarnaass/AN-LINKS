import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/shared/db";
import { enforceRateLimitAsync } from "@/shared/lib/rate-limiter";
import { isLinkWithinSchedule } from "@/features/bio/utils/link-schedule";
import { createSignedLinkUnlockToken } from "@/features/links/server/link-validation.helper";
import { resolveApiLocale } from "@/shared/i18n/utils/public-html-locale";
import { getPublicApiCopy } from "@/shared/i18n/utils/public-api-i18n";

/**
 * Verifies a link's PIN code server-side without exposing the raw PIN in public HTML.
 */
export async function POST(request: NextRequest) {
  const t = getPublicApiCopy(resolveApiLocale(request));
  try {
    const body = await request.json().catch(() => ({}));
    const linkId = typeof body.linkId === "string" ? body.linkId.trim() : "";
    const pin = typeof body.pin === "string" ? body.pin.trim() : "";

    if (!linkId) {
      return NextResponse.json({ success: false, error: t.linkIdReq }, { status: 400 });
    }

    const limited = await enforceRateLimitAsync(
      request,
      `verify_pin:${linkId}`,
      { maxAttempts: 10, windowMs: 5 * 60 * 1000 }
    );
    if (limited) return limited;

    const link = await prisma.link.findUnique({
      where: { id: linkId },
      select: {
        id: true,
        pinCode: true,
        isActive: true,
        isArchived: true,
        scheduledStart: true,
        scheduledEnd: true,
        user: {
          select: {
            isSuspended: true,
            isDeleted: true,
            profile: { select: { isPublished: true } },
          },
        },
      },
    });

    if (
      !link ||
      !link.isActive ||
      link.isArchived ||
      link.user?.isSuspended ||
      link.user?.isDeleted ||
      link.user?.profile?.isPublished === false ||
      !isLinkWithinSchedule(link)
    ) {
      return NextResponse.json({ success: false, error: t.linkUnavailable }, { status: 404 });
    }

    if (link.pinCode && link.pinCode !== pin) {
      return NextResponse.json(
        { success: false, error: t.pinInvalid },
        { status: 403 }
      );
    }

    return NextResponse.json({
      success: true,
      redirectUrl: link.pinCode
        ? `/go/${link.id}?unlock=${encodeURIComponent(createSignedLinkUnlockToken(link.id))}`
        : `/go/${link.id}`,
    });
  } catch (error) {
    console.error("Verify link PIN error:", error);
    return NextResponse.json(
      { success: false, error: t.pinVerifyErr },
      { status: 500 }
    );
  }
}
