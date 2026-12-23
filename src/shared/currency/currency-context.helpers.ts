import {
  BASELINE_RATES_TO_USD,
  convertMoney,
  formatMoney,
  normalizeCurrencyCode,
  resolveCurrencySpec,
  type CurrencySpec,
  type PublicCurrencyDTO,
} from "@/shared/lib/money";

export const STORAGE_CURRENCY_KEY = "anlinks_preferred_currency";

export interface UserCurrencyContextValue {
  activeCurrency: CurrencySpec;
  baseCurrency: CurrencySpec;
  currencies: CurrencySpec[];
  isReady: boolean;
  setCurrency: (code: string) => Promise<void>;
  convertPrice: (amount: number, fromCurrency?: string | null, toCurrency?: string | null) => number;
  formatPrice: (amount: number, fromCurrency?: string | null, toCurrency?: string | null) => string;
}

export const DEFAULT_FALLBACK_CURRENCIES: CurrencySpec[] = [
  resolveCurrencySpec("USD"),
  resolveCurrencySpec("SAR"),
  resolveCurrencySpec("AED"),
  resolveCurrencySpec("KWD"),
  resolveCurrencySpec("EGP"),
  resolveCurrencySpec("EUR"),
];

export function currencyDtoToSpec(dto: PublicCurrencyDTO): CurrencySpec {
  const code = normalizeCurrencyCode(dto.code);
  const base = resolveCurrencySpec(code);
  return {
    ...base,
    nameAr: dto.nameAr || base.nameAr,
    nameEn: dto.nameEn || base.nameEn,
    symbol: dto.symbol || base.symbol,
    symbolEn: dto.symbolEn || base.symbolEn,
    decimals: dto.decimals ?? base.decimals,
    exchangeRateToUSD: dto.rate > 0 ? dto.rate : base.exchangeRateToUSD,
    isBaseCurrency: Boolean(dto.isBase),
    isActive: true,
    autoDetectCountries: dto.countries ?? base.autoDetectCountries,
  };
}

export function buildCurrencySpecMap(currencies: CurrencySpec[]) {
  const map: Record<string, CurrencySpec> = {};
  const rates: Record<string, number> = { ...BASELINE_RATES_TO_USD };
  for (const c of currencies) {
    map[c.code] = c;
    if (c.exchangeRateToUSD > 0) rates[c.code] = c.exchangeRateToUSD;
  }
  return { map, rates };
}

export function createFallbackCurrencyContext(locale: string): UserCurrencyContextValue {
  const usd = resolveCurrencySpec("USD");
  const sar = resolveCurrencySpec("SAR");
  const specs: Record<string, CurrencySpec> = { USD: usd, SAR: sar };
  const convertPrice = (amount: number, from?: string | null, to?: string | null) =>
    convertMoney({
      amount,
      fromCurrency: from || "USD",
      toCurrency: to || "USD",
      specs,
      rates: BASELINE_RATES_TO_USD,
    });

  return {
    activeCurrency: usd,
    baseCurrency: usd,
    currencies: [usd, sar],
    isReady: false,
    setCurrency: async () => {},
    convertPrice,
    formatPrice: (amount, from, to) => {
      const tgt = normalizeCurrencyCode(to || "USD");
      return formatMoney(convertPrice(amount, from, tgt), specs[tgt] || usd, locale);
    },
  };
}
