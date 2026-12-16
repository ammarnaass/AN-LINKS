import { prisma } from "@/shared/db";
import { BASELINE_RATES_TO_USD, convertMoney, roundMoney } from "@/shared/lib/money";

export function normalizeAffiliateCode(code: string): string {
  return code.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, "");
}

/**
 * Converts a commission amount from its order/booking currency to SAR
 * using DB `CurrencyConfig.exchangeRateToUSD` via unified `convertMoney`.
 */
export async function normalizeCommissionToSar(commissionAmount: number, currency: string): Promise<number> {
  const code = (currency || "SAR").toUpperCase();
  const rounded = roundMoney(commissionAmount, code);
  if (code === "SAR" || rounded === 0) return rounded;

  const rateMap: Record<string, number> = { ...BASELINE_RATES_TO_USD };

  try {
    if (typeof prisma.currencyConfig?.findMany === "function") {
      const rows = await prisma.currencyConfig.findMany({
        where: { code: { in: [code, "SAR"] } },
        select: { code: true, exchangeRateToUSD: true },
      });
      if (Array.isArray(rows)) {
        for (const r of rows) {
          if (r?.code && Number(r.exchangeRateToUSD) > 0) {
            rateMap[r.code.toUpperCase()] = Number(r.exchangeRateToUSD);
          }
        }
      }
    } else if (typeof prisma.currencyConfig?.findUnique === "function") {
      const [srcRow, sarRow] = await Promise.all([
        prisma.currencyConfig.findUnique({ where: { code }, select: { exchangeRateToUSD: true } }),
        prisma.currencyConfig.findUnique({ where: { code: "SAR" }, select: { exchangeRateToUSD: true } }),
      ]);
      if (srcRow?.exchangeRateToUSD && srcRow.exchangeRateToUSD > 0) rateMap[code] = srcRow.exchangeRateToUSD;
      if (sarRow?.exchangeRateToUSD && sarRow.exchangeRateToUSD > 0) rateMap.SAR = sarRow.exchangeRateToUSD;
    }
  } catch {
    // Graceful fallback to baseline exchange rates
  }

  return convertMoney({
    amount: commissionAmount,
    fromCurrency: code,
    toCurrency: "SAR",
    rates: rateMap,
    fallbackRates: BASELINE_RATES_TO_USD,
  });
}
