import { prisma } from "@/shared/db";
import { FALLBACK_RATES_TO_USD } from "@/shared/lib/revenue-aggregation";

export function normalizeAffiliateCode(code: string): string {
  return code.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, "");
}

/**
 * Converts a commission amount from its order/booking currency to SAR
 * using DB `CurrencyConfig.exchangeRateToUSD` with deterministic fallback rates.
 */
export async function normalizeCommissionToSar(commissionAmount: number, currency: string): Promise<number> {
  const code = (currency || "SAR").toUpperCase();
  const rounded = Math.round(commissionAmount * 100) / 100;
  if (code === "SAR" || rounded === 0) return rounded;

  let sourceRateToUsd: number | undefined;
  let sarRateToUsd: number | undefined;

  try {
    if (typeof prisma.currencyConfig?.findMany === "function") {
      const rows = await prisma.currencyConfig.findMany({
        where: { code: { in: [code, "SAR"] } },
        select: { code: true, exchangeRateToUSD: true },
      });
      if (Array.isArray(rows)) {
        sourceRateToUsd = rows.find((r) => r.code.toUpperCase() === code)?.exchangeRateToUSD;
        sarRateToUsd = rows.find((r) => r.code.toUpperCase() === "SAR")?.exchangeRateToUSD;
      }
    } else if (typeof prisma.currencyConfig?.findUnique === "function") {
      const [srcRow, sarRow] = await Promise.all([
        prisma.currencyConfig.findUnique({ where: { code }, select: { exchangeRateToUSD: true } }),
        prisma.currencyConfig.findUnique({ where: { code: "SAR" }, select: { exchangeRateToUSD: true } }),
      ]);
      sourceRateToUsd = srcRow?.exchangeRateToUSD;
      sarRateToUsd = sarRow?.exchangeRateToUSD;
    }
  } catch {
    // Graceful fallback to baseline exchange rates
  }

  const resolvedSarRate = sarRateToUsd && sarRateToUsd > 0 ? sarRateToUsd : FALLBACK_RATES_TO_USD.SAR;
  const resolvedSourceRate = sourceRateToUsd && sourceRateToUsd > 0 ? sourceRateToUsd : FALLBACK_RATES_TO_USD[code];
  if (!resolvedSourceRate || resolvedSourceRate <= 0) return rounded;

  return Math.round(((commissionAmount / resolvedSourceRate) * resolvedSarRate) * 100) / 100;
}
