import { NextRequest, NextResponse } from "next/server";
import { enforceRateLimitAsync } from "@/shared/lib/rate-limiter";
import { executeBioStoreCheckoutRequest, mapBioCheckoutError } from "@/features/products/server";
import { resolveApiLocale } from "@/shared/i18n/utils/public-html-locale";

interface RouteParams {
  params: Promise<{ username: string }>;
}

export async function POST(request: NextRequest, { params }: RouteParams) {
  try {
    const limited = await enforceRateLimitAsync(request, "bio_checkout", {
      maxAttempts: 15,
      windowMs: 10 * 60 * 1000,
    });
    if (limited) return limited;

    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const reqLocale = resolveApiLocale(
      request,
      typeof body?.locale === "string" ? body.locale : null
    );
    const { username } = await params;

    const outcome = await executeBioStoreCheckoutRequest({
      username,
      body: body && typeof body === "object" ? body : {},
      reqLocale,
      countryHeader: request.headers.get("cf-ipcountry") || request.headers.get("x-vercel-ip-country"),
      origin: request.nextUrl.origin || "",
      rawRefCode: request.cookies.get("anlinks_ref")?.value?.trim() || null,
      errorLocale: resolveApiLocale(request),
    });

    const res = NextResponse.json(outcome.payload, { status: outcome.status });
    if (outcome.claimSig) {
      res.cookies.set("anlinks_claim_sig", outcome.claimSig, {
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        path: "/",
        maxAge: 3600,
      });
    }
    return res;
  } catch (error) {
    const outcome = mapBioCheckoutError(error, resolveApiLocale(request));
    return NextResponse.json(outcome.payload, { status: outcome.status });
  }
}
