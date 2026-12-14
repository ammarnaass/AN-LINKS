import { prisma } from "@/shared/db";

export interface CurrencyRateRow {
  code: string;
  exchangeRateToUSD: number;
}

export interface CurrencyConfigClientLike {
  currencyConfig?: {
    findMany?: (args?: {
      where?: { isActive?: boolean };
      select?: { code: true; exchangeRateToUSD: true };
    }) => PromiseLike<CurrencyRateRow[]>;
  };
}

/**
 * Fetches `{ code, exchangeRateToUSD }` currency rate rows with safe fallback when mocked or offline.
 */
export async function fetchCurrencyRatesRows(options?: {
  activeOnly?: boolean;
  db?: CurrencyConfigClientLike;
}): Promise<CurrencyRateRow[]> {
  const client = options?.db ?? (prisma as unknown as CurrencyConfigClientLike);
  if (typeof client.currencyConfig?.findMany !== "function") return [];

  try {
    const rows = await client.currencyConfig.findMany({
      ...(options?.activeOnly ? { where: { isActive: true } } : {}),
      select: { code: true, exchangeRateToUSD: true },
    });
    return Array.isArray(rows) ? rows : [];
  } catch {
    return [];
  }
}
