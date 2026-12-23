import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/features/auth/server";
import { enforceSameOrigin } from "@/shared/lib/request-security";
import { resolveApiLocale } from "@/shared/i18n/utils/public-html-locale";
import { getOrCreateUserNfcCard } from "@/features/nfc-card/server/nfc-card.service";
import { computeNfcOrderQuote } from "@/features/nfc-card/server/nfc-pricing.service";

export async function POST(request: NextRequest) {
  const csrfBlocked = enforceSameOrigin(request);
  if (csrfBlocked) return csrfBlocked;

  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    const locale = resolveApiLocale(request);
    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const card = await getOrCreateUserNfcCard(session.user.id);
    const material =
      typeof body.material === "string" && body.material.trim()
        ? body.material.trim()
        : card.material;

    const quote = await computeNfcOrderQuote({
      material,
      quantity: body.quantity,
      country: typeof body.country === "string" ? body.country : undefined,
      carrier: typeof body.carrier === "string" ? body.carrier : undefined,
      couponCode: typeof body.couponCode === "string" ? body.couponCode : undefined,
      requestedCurrency: typeof body.currency === "string" ? body.currency : undefined,
      userId: session.user.id,
      locale,
    });

    return NextResponse.json({ success: true, quote });
  } catch (err) {
    console.error("NFC quote error:", err);
    return NextResponse.json({ success: false, error: "Failed to calculate quote" }, { status: 500 });
  }
}
