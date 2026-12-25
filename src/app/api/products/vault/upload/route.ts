import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/features/auth/server";
import { enforceSameOrigin } from "@/shared/lib/request-security";
import { enforceRateLimitAsync } from "@/shared/lib/rate-limiter";
import { processVaultUpload } from "@/features/products/server";
import { resolveApiLocale } from "@/shared/i18n/utils/public-html-locale";
import { safeCaughtErrorResponse } from "@/shared/lib/safe-api-error";
import { getCommerceExtraApiCopy } from "@/shared/i18n/utils/commerce-extra-api-i18n";

export async function POST(req: NextRequest) {
  const csrfBlocked = enforceSameOrigin(req);
  if (csrfBlocked) return csrfBlocked;
  const t = getCommerceExtraApiCopy(resolveApiLocale(req));

  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ success: false, error: t.unauthorized }, { status: 401 });
  }

  const limited = await enforceRateLimitAsync(
    req,
    "vault_upload",
    { maxAttempts: 15, windowMs: 10 * 60 * 1000 },
    session.user.id
  );
  if (limited) return limited;

  try {
    const outcome = await processVaultUpload({ request: req, creatorId: session.user.id, t });
    return NextResponse.json(outcome.payload, { status: outcome.status });
  } catch (err: unknown) {
    return safeCaughtErrorResponse(err, t.vaultUploadErr, 400, "Products vault upload error", resolveApiLocale(req));
  }
}
