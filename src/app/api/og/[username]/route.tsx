import { ImageResponse } from "next/og";
import { NextRequest } from "next/server";
import { getPublicOgCardData, renderBioOgCardElement } from "@/features/bio/server";
import { resolvePublicLocale } from "@/shared/i18n/utils/public-html-locale";

interface RouteParams {
  params: Promise<{ username: string }>;
}

export async function GET(request: NextRequest, { params }: RouteParams) {
  const { username } = await params;
  const cleanUsername = decodeURIComponent(username).toLowerCase().trim();
  const locale = resolvePublicLocale({
    langParam: request.nextUrl.searchParams.get("lang"),
    cookieHeader: request.headers.get("cookie"),
    acceptLanguage: request.headers.get("accept-language"),
  });

  const data = await getPublicOgCardData(cleanUsername, locale);
  return new ImageResponse(renderBioOgCardElement(data), { width: 1200, height: 630 });
}
