import { NextRequest, NextResponse } from "next/server";
import { enforceRateLimitAsync } from "@/shared/lib/rate-limiter";
import { resolveAuthorizedVaultDownload } from "@/features/products/server";
import { resolveApiLocale } from "@/shared/i18n/utils/public-html-locale";
import { getPublicApiCopy } from "@/shared/i18n/utils/public-api-i18n";

export async function GET(req: NextRequest, { params }: { params: Promise<{ productId: string }> }) {
  const limited = await enforceRateLimitAsync(req, "product_vault_download", { maxAttempts: 40, windowMs: 60 * 1000 });
  if (limited) return limited;

  const t = getPublicApiCopy(resolveApiLocale(req));
  try {
    const { productId } = await params;
    const outcome = await resolveAuthorizedVaultDownload({
      productId,
      token: req.nextUrl.searchParams.get("token"),
      reqOrigin: req.nextUrl.origin,
      copy: t,
    });

    if (outcome.kind === "error") {
      return NextResponse.json({ success: false, error: outcome.error }, { status: outcome.status });
    }
    if (outcome.kind === "redirect") {
      return outcome.secureHeaders
        ? NextResponse.redirect(outcome.url, {
            status: 302,
            headers: { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" },
          })
        : NextResponse.redirect(outcome.url);
    }

    return new NextResponse(new Uint8Array(outcome.buffer), {
      status: 200,
      headers: {
        "Content-Type": outcome.contentType,
        "Content-Disposition": `attachment; filename="${outcome.asciiFallback}"; filename*=UTF-8''${encodeURIComponent(outcome.fileName)}`,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    console.error("Vault download error:", error);
    return NextResponse.json({ success: false, error: t.downloadErr }, { status: 500 });
  }
}
