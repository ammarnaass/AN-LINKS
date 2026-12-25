import { BASELINE_RATES_TO_USD, convertMoney } from "@/shared/lib/money";

export function toCurrency(
  amount: number,
  currency: string | null | undefined,
  rates: Record<string, number>,
  targetCurrency = "SAR"
): number {
  return convertMoney({
    amount,
    fromCurrency: currency,
    toCurrency: targetCurrency,
    rates,
    fallbackRates: BASELINE_RATES_TO_USD,
  });
}

export function toSar(amount: number, currency: string | null | undefined, rates: Record<string, number>): number {
  return toCurrency(amount, currency, rates, "SAR");
}
