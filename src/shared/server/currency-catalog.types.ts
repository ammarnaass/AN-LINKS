export interface CurrencyConfigRowLike {
  code: string;
  nameAr?: string | null;
  nameEn?: string | null;
  symbol?: string | null;
  symbolEn?: string | null;
  decimals?: number | null;
  exchangeRateToUSD: number;
  isBaseCurrency?: boolean | null;
  isActive?: boolean | null;
  isRateLocked?: boolean | null;
  fxRateSource?: string | null;
  fxRateUpdatedAt?: Date | string | null;
  autoDetectCountries?: string[] | null;
}

export interface CurrencyCatalogDbLike {
  currencyConfig?: {
    findMany?: (args?: Record<string, unknown>) => PromiseLike<CurrencyConfigRowLike[]>;
    update?: (args: Record<string, unknown>) => PromiseLike<unknown>;
  };
  $transaction?: <T>(fn: (tx: unknown) => Promise<T>) => Promise<T>;
}
