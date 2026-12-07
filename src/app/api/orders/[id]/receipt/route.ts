import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/features/auth/server/auth.options";
import {
  buildBuyerOrderReceipt,
  buildCreatorOrderReceipt,
} from "@/features/orders/server/order-receipt.service";
import { renderBuyerOrderReceiptHtml } from "@/features/orders/server/order-receipt-html.helper";
import { verifyBuyerLibraryToken } from "@/features/orders/server/buyer-library.service";
import { resolveApiLocale } from "@/shared/i18n/utils/public-html-locale";
import { getCommercialApiCopy } from "@/shared/i18n/utils/commerce-api-i18n";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const reqLocale = resolveApiLocale(req, req.nextUrl.searchParams.get("lang"));
  const copy = getCommercialApiCopy(reqLocale);
  const buyerToken = req.nextUrl.searchParams.get("token")?.trim();

  if (buyerToken) {
    const check = verifyBuyerLibraryToken(buyerToken);
    if (!check.valid || !check.email) {
      return NextResponse.json(
        { success: false, error: copy.sessionInvalid },
        { status: 401 }
      );
    }
    try {
      const receipt = await buildBuyerOrderReceipt(id, check.email, reqLocale);
      const accept = req.headers.get("accept") || "";
      const format = req.nextUrl.searchParams.get("format");
      if (format !== "json" && !accept.includes("application/json")) {
        return new NextResponse(renderBuyerOrderReceiptHtml(receipt, reqLocale), {
          status: 200,
          headers: {
            "Content-Type": "text/html; charset=utf-8",
            "Cache-Control": "private, no-store",
            "X-Content-Type-Options": "nosniff",
          },
        });
      }
      return NextResponse.json({ success: true, receipt });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : copy.receiptFetchErr;
      return NextResponse.json({ success: false, error: msg }, { status: 404 });
    }
  }

  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ success: false, error: copy.unauthorized }, { status: 401 });
  }

  try {
    const receipt = await buildCreatorOrderReceipt(id, session.user.id, reqLocale);
    return NextResponse.json({ success: true, receipt });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : copy.receiptFetchErr;
    return NextResponse.json({ success: false, error: msg }, { status: 404 });
  }
}
