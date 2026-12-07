import { NextRequest, NextResponse } from "next/server";
import { resolveNfcScan } from "@/features/nfc-card/services/nfc-card.service";
import { getNfcAppOrigin } from "@/features/nfc-card/services/nfc-scan.service";
import { shouldCountClick } from "@/features/analytics/server";
import { enforceRateLimitAsync } from "@/shared/lib/rate-limiter";
import { escapeHtml } from "@/shared/lib/html-escape";
import { getPublicHtmlCopy, resolvePublicLocale } from "@/shared/i18n/utils/public-html-locale";

interface RouteParams {
  params: Promise<{ code: string }>;
}

export async function GET(request: NextRequest, { params }: RouteParams) {
  const rateLimit = await enforceRateLimitAsync(request, "nfc_scan", {
    maxAttempts: 60,
    windowMs: 60 * 1000,
  });
  if (rateLimit) return rateLimit;

  const { code } = await params;
  const srcParam = request.nextUrl.searchParams.get("src");
  const source = srcParam === "qr" ? "qr" : "nfc";
  const countScan = shouldCountClick(request.headers.get("user-agent"), request.headers);

  const canonicalOrigin = getNfcAppOrigin(request.nextUrl.origin);
  const resolution = await resolveNfcScan(code, source, canonicalOrigin, { countScan });

  if (resolution.status === "NOT_FOUND") {
    return NextResponse.redirect(new URL("/", canonicalOrigin));
  }

  if (resolution.status === "DISABLED") {
    const locale = resolvePublicLocale({
      langParam: request.nextUrl.searchParams.get("lang"),
      cookieHeader: request.headers.get("cookie"),
      acceptLanguage: request.headers.get("accept-language"),
    });
    const safeTitle = escapeHtml(resolution.cardTitle || "NFC");
    const ui = getPublicHtmlCopy(locale);
    const copy = ui.nfc(safeTitle);
    const html = `<!DOCTYPE html><html lang="${ui.lang}" dir="${ui.dir}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${copy.title}</title></head><body style="margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#090d16;color:#f8fafc;font-family:system-ui,sans-serif;padding:24px"><div style="max-width:420px;text-align:center;background:#111827;border:1px solid rgba(255,255,255,.1);border-radius:20px;padding:32px"><h1 style="font-size:20px;margin:0 0 10px">${copy.heading}</h1><p style="font-size:14px;color:#94a3b8;line-height:1.7;margin:0 0 20px">${copy.body}</p><a href="/" style="display:inline-block;padding:10px 20px;border-radius:12px;background:#10b981;color:#052e16;font-weight:700;text-decoration:none;font-size:13px">${copy.cta}</a></div></body></html>`;
    return new NextResponse(html, {
      status: 200,
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "X-Content-Type-Options": "nosniff",
      },
    });
  }

  if (resolution.status === "VCARD") {
    const safeFilename = resolution.filename.replace(/[^a-zA-Z0-9._-]/g, "_") || "card.vcf";
    return new NextResponse(resolution.vcf, {
      status: 200,
      headers: {
        "Content-Type": "text/vcard; charset=utf-8",
        "Content-Disposition": `attachment; filename="${safeFilename}"`,
        "X-Content-Type-Options": "nosniff",
      },
    });
  }

  return NextResponse.redirect(resolution.url, 302);
}
