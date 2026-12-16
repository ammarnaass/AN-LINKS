import { prisma } from "@/shared/db";
import { logFinancialAudit } from "@/shared/lib/financial-audit.server";
import { normalizeCurrencyCode } from "@/shared/lib/money";
import type { CurrencyCatalogDbLike } from "./currency-catalog.server";

export interface LiveForexFetchResult {
  provider: "open-er-api";
  rates: Record<string, number>;
  fetchedAt: string;
}

export interface SkippedCurrencySyncItem {
  code: string;
  reason: "USD_LOCKED" | "RATE_LOCKED" | "MISSING_IN_PROVIDER" | "SWING_EXCEEDS_25_PERCENT" | "UNCHANGED";
  previousRate: number;
  nextRate?: number;
}

export interface SyncLiveExchangeRatesResult {
  success: true;
  provider: "open-er-api";
  updatedCount: number;
  updatedCodes: string[];
  skippedCount: number;
  skipped: SkippedCurrencySyncItem[];
  fetchedAt: string;
}

const MAX_AUTO_SWING_RATIO = 0.25;

/**
 * Fetches live USD-based FX rates using `cache: "no-store"` and strict response validation.
 * Never silently returns static baseline fallback rates.
 */
export async function fetchLiveExchangeRatesFromProvider(): Promise<LiveForexFetchResult> {
  const response = await fetch("https://open.er-api.com/v6/latest/USD", {
    cache: "no-store",
    signal: AbortSignal.timeout(8000),
  });

  if (!response.ok) {
    throw new Error(`FOREX_UPSTREAM_HTTP_${response.status}`);
  }

  const payload = (await response.json()) as { result?: string; rates?: Record<string, number> };
  if (payload?.result !== "success" || !payload.rates || typeof payload.rates !== "object") {
    throw new Error("FOREX_UPSTREAM_INVALID_PAYLOAD");
  }

  return {
    provider: "open-er-api",
    rates: payload.rates,
    fetchedAt: new Date().toISOString(),
  };
}

/**
 * Syncs unlocked non-USD CurrencyConfig rows inside a single transaction and writes an audit entry.
 * Skips abnormal swings >25% unless `force: true` is passed explicitly.
 */
export async function syncLiveExchangeRates(
  adminId: string,
  options?: { force?: boolean; db?: CurrencyCatalogDbLike }
): Promise<SyncLiveExchangeRatesResult> {
  const live = await fetchLiveExchangeRatesFromProvider();
  const client = options?.db ?? (prisma as unknown as CurrencyCatalogDbLike);

  if (typeof client?.currencyConfig?.findMany !== "function") {
    throw new Error("CURRENCY_DB_UNAVAILABLE");
  }

  const dbCurrencies = (await client.currencyConfig.findMany()) ?? [];
  const updates: Array<{ code: string; previousRate: number; nextRate: number }> = [];
  const skipped: SkippedCurrencySyncItem[] = [];
  const syncTime = new Date(live.fetchedAt);

  for (const row of dbCurrencies) {
    const code = normalizeCurrencyCode(row.code);
    const previousRate = Number(row.exchangeRateToUSD) || 0;

    if (code === "USD") {
      skipped.push({ code, reason: "USD_LOCKED", previousRate, nextRate: 1.0 });
      continue;
    }

    if (row.isRateLocked) {
      skipped.push({ code, reason: "RATE_LOCKED", previousRate });
      continue;
    }

    const rawNext = Number(live.rates[code]);
    if (!Number.isFinite(rawNext) || rawNext <= 0) {
      skipped.push({ code, reason: "MISSING_IN_PROVIDER", previousRate });
      continue;
    }

    const nextRate = Math.round(rawNext * 10000) / 10000;
    if (nextRate === previousRate) {
      skipped.push({ code, reason: "UNCHANGED", previousRate, nextRate });
      continue;
    }

    if (previousRate > 0 && !options?.force) {
      const swing = Math.abs(nextRate - previousRate) / previousRate;
      if (swing > MAX_AUTO_SWING_RATIO) {
        skipped.push({ code, reason: "SWING_EXCEEDS_25_PERCENT", previousRate, nextRate });
        continue;
      }
    }

    updates.push({ code, previousRate, nextRate });
  }

  const runUpdates = async (txClient: CurrencyCatalogDbLike) => {
    for (const item of updates) {
      await txClient.currencyConfig?.update?.({
        where: { code: item.code },
        data: {
          exchangeRateToUSD: item.nextRate,
          fxRateSource: "AUTO",
          fxRateUpdatedAt: syncTime,
        },
      });
    }
  };

  if (updates.length > 0) {
    if (typeof client.$transaction === "function") {
      await client.$transaction(async (tx) => runUpdates(tx as CurrencyCatalogDbLike));
    } else {
      await runUpdates(client);
    }
  }

  await logFinancialAudit(adminId, "SYNC_EXCHANGE_RATES", "CurrencyConfig", null, {
    provider: live.provider,
    force: Boolean(options?.force),
    updatedCount: updates.length,
    updatedCodes: updates.map((u) => u.code),
    skippedCount: skipped.length,
  });

  return {
    success: true,
    provider: live.provider,
    updatedCount: updates.length,
    updatedCodes: updates.map((u) => u.code),
    skippedCount: skipped.length,
    skipped,
    fetchedAt: live.fetchedAt,
  };
}
