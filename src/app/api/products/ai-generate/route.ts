import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/features/auth/server";
import { enforceSameOrigin } from "@/shared/lib/request-security";
import { enforceRateLimitAsync } from "@/shared/lib/rate-limiter";
import { generateProductForCreator, type AiGenerateBody } from "@/features/ai/server";
import { resolveApiLocale } from "@/shared/i18n/utils/public-html-locale";
import { safeCaughtErrorResponse } from "@/shared/lib/safe-api-error";
import { getCommerceExtraApiCopy } from "@/shared/i18n/utils/commerce-extra-api-i18n";

export async function POST(req: NextRequest) {
  const csrfBlocked = enforceSameOrigin(req);
  if (csrfBlocked) return csrfBlocked;
  const reqLocale = resolveApiLocale(req);
  const t = getCommerceExtraApiCopy(reqLocale);

  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ success: false, error: t.unauthorizedAccess }, { status: 401 });
  }

  const limited = await enforceRateLimitAsync(
    req,
    "products_ai_generate",
    { maxAttempts: 10, windowMs: 60 * 1000 },
    session.user.id
  );
  if (limited) return limited;

  try {
    const body = (await req.json().catch(() => ({}))) as AiGenerateBody;
    const outcome = await generateProductForCreator({
      userId: session.user.id,
      role: session.user.role,
      body,
      reqLocale,
      t,
    });
    return NextResponse.json(outcome.payload, { status: outcome.status });
  } catch (err: unknown) {
    return safeCaughtErrorResponse(err, t.aiGenErr, 400, "Products AI generate error", reqLocale);
  }
}
