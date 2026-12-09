import { NextRequest, NextResponse } from "next/server";
import { getServerAuthStatus } from "@/features/auth/server/session-guard";
import { enforceSameOrigin } from "@/shared/lib/request-security";
import { enforceRateLimitAsync } from "@/shared/lib/rate-limiter";
import {
  getOrCreateUserNfcCard,
  updateUserNfcCard,
} from "@/features/nfc-card/services/nfc-card.service";
import { safeApiErrorResponse } from "@/shared/lib/safe-api-error";
import { resolveApiLocale } from "@/shared/i18n/utils/public-html-locale";
import { getCommerceExtraApiCopy } from "@/shared/i18n/utils/commerce-extra-api-i18n";

export async function GET(request: NextRequest) {
  const t = getCommerceExtraApiCopy(resolveApiLocale(request));
  try {
    const auth = await getServerAuthStatus();
    if (!auth.isAuthenticated || !auth.user?.id) {
      return NextResponse.json({ success: false, error: t.unauthorized }, { status: 401 });
    }
    const card = await getOrCreateUserNfcCard(auth.user.id);
    return NextResponse.json({ success: true, card }, { status: 200 });
  } catch (err) {
    return safeApiErrorResponse(err, t.nfcFetchErr, 500, "NFC card GET error");
  }
}

export async function PUT(request: NextRequest) {
  const csrfBlocked = enforceSameOrigin(request);
  if (csrfBlocked) return csrfBlocked;
  const t = getCommerceExtraApiCopy(resolveApiLocale(request));

  const rateLimit = await enforceRateLimitAsync(request, "nfc_card_update", {
    maxAttempts: 25,
    windowMs: 60 * 1000,
  });
  if (rateLimit) return rateLimit;

  try {
    const auth = await getServerAuthStatus();
    if (!auth.isAuthenticated || !auth.user?.id) {
      return NextResponse.json({ success: false, error: t.unauthorized }, { status: 401 });
    }
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json({ success: false, error: t.invalidRequest }, { status: 400 });
    }
    const card = await updateUserNfcCard(auth.user.id, body);
    return NextResponse.json({
      success: true,
      message: t.nfcSavedOk,
      card,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : t.invalidRequest;
    return NextResponse.json({ success: false, error: message }, { status: 400 });
  }
}
