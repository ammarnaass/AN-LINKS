import { NextRequest, NextResponse } from "next/server";
import { getServerAuthStatus } from "@/features/auth/server/session-guard";
import { enforceSameOrigin } from "@/shared/lib/request-security";
import { enforceRateLimitAsync } from "@/shared/lib/rate-limiter";
import {
  getOrCreateUserNfcCard,
  updateUserNfcCard,
} from "@/features/nfc-card/services/nfc-card.service";

export async function GET() {
  try {
    const auth = await getServerAuthStatus();
    if (!auth.isAuthenticated || !auth.user?.id) {
      return NextResponse.json({ success: false, error: "غير مصرح" }, { status: 401 });
    }
    const card = await getOrCreateUserNfcCard(auth.user.id);
    return NextResponse.json({ success: true, card }, { status: 200 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "تعذر جلب بيانات بطاقة NFC";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}

export async function PUT(request: NextRequest) {
  const csrfBlocked = enforceSameOrigin(request);
  if (csrfBlocked) return csrfBlocked;

  const rateLimit = await enforceRateLimitAsync(request, "nfc_card_update", {
    maxAttempts: 25,
    windowMs: 60 * 1000,
  });
  if (rateLimit) return rateLimit;

  try {
    const auth = await getServerAuthStatus();
    if (!auth.isAuthenticated || !auth.user?.id) {
      return NextResponse.json({ success: false, error: "غير مصرح" }, { status: 401 });
    }
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json({ success: false, error: "صيغة الطلب غير صالحة" }, { status: 400 });
    }
    const card = await updateUserNfcCard(auth.user.id, body);
    return NextResponse.json({
      success: true,
      message: "تم حفظ إعدادات وتصميم بطاقة NFC بنجاح",
      card,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "فشل حفظ إعدادات البطاقة";
    return NextResponse.json({ success: false, error: message }, { status: 400 });
  }
}
