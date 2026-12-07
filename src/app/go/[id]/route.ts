import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/shared/db";
import { enforceRateLimitAsync } from "@/shared/lib/rate-limiter";
import { recordLinkClick } from "@/features/analytics/services/tracking.service";
import { appendTrackingParams } from "@/shared/utils/url-sanitizer";
import { isLinkWithinSchedule } from "@/features/bio/utils/link-schedule";
import { resolveLinkVariant, recordVariantClickTx } from "@/features/links/server/link-ab.service";
import { verifySignedLinkUnlockToken } from "@/features/links/server/link-validation.helper";
import { runInBackground } from "@/shared/lib/background-task";

function constantTimeEquals(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

interface RouteParams {
  params: Promise<{ id: string }>;
}

export async function GET(request: NextRequest, { params }: RouteParams) {
  const { id } = await params;

  if (!id) {
    return NextResponse.redirect(new URL("/not-found", request.url));
  }

  try {
    const link = await prisma.link.findUnique({
      where: { id },
      include: {
        user: { select: { isSuspended: true, isDeleted: true, profile: { select: { isPublished: true } } } },
        platform: { select: { isEnabled: true } },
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
      return NextResponse.redirect(new URL("/not-found", request.url));
    }

    if (link.pinCode) {
      const limited = await enforceRateLimitAsync(
        request,
        `go_pin:${id}`,
        { maxAttempts: 10, windowMs: 5 * 60 * 1000 }
      );
      if (limited) return limited;

      const unlockToken = request.nextUrl.searchParams.get("unlock");
      const suppliedPin = request.nextUrl.searchParams.get("pin")?.trim() || "";
      const tokenValid = verifySignedLinkUnlockToken(unlockToken, id);
      if (!tokenValid && (!suppliedPin || !constantTimeEquals(suppliedPin, link.pinCode))) {
        return NextResponse.json(
          { success: false, error: "هذا الرابط محمي برمز سري (PIN)" },
          { status: 403 }
        );
      }
    }

    const rawCountry = request.headers.get("cf-ipcountry") || request.headers.get("x-vercel-ip-country");
    const country = (rawCountry && rawCountry !== "XX" && rawCountry !== "T1") ? rawCountry.toUpperCase().trim() : null;
    const city = request.headers.get("x-vercel-ip-city") || null;
    const userAgent = request.headers.get("user-agent");
    const referer = request.headers.get("referer");
    const utmSource = request.nextUrl.searchParams.get("utm_source")?.trim() || null;

    // Resolve A/B variant if A/B testing is enabled for this link
    const resolved = resolveLinkVariant(link);

    // Schedule click and A/B analytics via Next.js after() so serverless doesn't drop them
    await runInBackground(() =>
      recordLinkClick(link.id, userAgent, request.headers, {
        country,
        city,
        platformId: link.platformId,
        referer,
        utmSource,
      })
    );

    if (link.abTestEnabled && link.abVariantUrl) {
      await runInBackground(() => recordVariantClickTx(prisma, link.id, resolved.variant));
    }

    // 302 Temporary Redirect to target destination while preserving UTM tracking params
    const destinationUrl = appendTrackingParams(resolved.url, request.nextUrl.searchParams);
    return NextResponse.redirect(destinationUrl, 302);
  } catch (error) {
    console.error("Redirect error:", error);
    return NextResponse.redirect(new URL("/", request.url));
  }
}

