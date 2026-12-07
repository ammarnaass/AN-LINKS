import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/shared/db";
import { detectVisitorCurrency } from "@/features/subscriptions/server";
import { safeApiErrorResponse } from "@/shared/lib/safe-api-error";

export async function GET(request: NextRequest) {
  try {
    const currencies = await prisma.currencyConfig.findMany({
      where: { isActive: true },
      orderBy: [{ isBaseCurrency: "desc" }, { code: "asc" }],
      select: {
        code: true,
        nameAr: true,
        symbol: true,
        exchangeRateToUSD: true,
        isBaseCurrency: true,
        autoDetectCountries: true,
      },
    });

    const detectedCurrency = await detectVisitorCurrency(request.headers);

    return NextResponse.json({
      success: true,
      baseCurrency: "USD",
      detectedCurrency,
      currencies,
    });
  } catch (error) {
    return safeApiErrorResponse(error, "فشل جلب قائمة العملات المتاحة", 500, "Currencies GET error");
  }
}
