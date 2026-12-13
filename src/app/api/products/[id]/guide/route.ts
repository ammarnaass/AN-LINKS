import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/features/auth/server";
import { enforceRateLimitAsync } from "@/shared/lib/rate-limiter";
import { renderBlueprintHtmlGuide } from "@/features/ai/server";
import type { ProductBlueprintDTO } from "@/features/ai";
import { resolveAuthorizedProductGuide } from "@/features/products/server";
import { safeApiErrorResponse } from "@/shared/lib/safe-api-error";
import { resolveApiLocale } from "@/shared/i18n/utils/public-html-locale";
import { getCommerceExtraApiCopy } from "@/shared/i18n/utils/commerce-extra-api-i18n";

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const t = getCommerceExtraApiCopy(resolveApiLocale(req));
  const limited = await enforceRateLimitAsync(req, "product_guide_get", { maxAttempts: 40, windowMs: 60 * 1000 });
  if (limited) return limited;

  try {
    const { id } = await params;
    const session = await getServerSession(authOptions);
    const resolved = await resolveAuthorizedProductGuide({
      id,
      sessionUserId: session?.user?.id,
      sessionRole: session?.user?.role,
      token: req.nextUrl.searchParams.get("token"),
      copy: t,
    });

    if (!resolved.ok) {
      return NextResponse.json({ success: false, error: resolved.error }, { status: resolved.status });
    }

    const html = renderBlueprintHtmlGuide(
      resolved.aiBlueprint as unknown as ProductBlueprintDTO,
      resolved.creatorUsername
    );

    return new NextResponse(html, {
      status: 200,
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
        "Content-Security-Policy":
          "sandbox allow-scripts allow-modals; default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'",
      },
    });
  } catch (error) {
    return safeApiErrorResponse(error, t.guideUnavailable, 500, "Product guide GET error");
  }
}
