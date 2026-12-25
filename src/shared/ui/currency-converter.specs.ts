import type { CurrencySpec } from "@/shared/lib/money";
import { toConverterSpec, type ConverterCurrencyOption } from "./currency-converter.helper";

export function resolveActiveSpecs(
  currencies: ConverterCurrencyOption[],
  officialCurrency?: string
): CurrencySpec[] {
  const inferredOfficial = (
    officialCurrency ||
    currencies.find((c) => ("isBaseCurrency" in c && c.isBaseCurrency) || ("isBase" in c && c.isBase))?.code ||
    "SAR"
  ).toUpperCase();
  return currencies
    .map((item) => toConverterSpec(item, inferredOfficial))
    .filter((s) => s.isActive);
}

export function resolveOfficialCurrency(officialCurrency: string | undefined, activeSpecs: CurrencySpec[]) {
  return (
    officialCurrency ||
    activeSpecs.find((s) => s.isBaseCurrency)?.code ||
    activeSpecs[0]?.code ||
    "SAR"
  ).toUpperCase();
}

export function resolveInitialToCode(
  initialToCurrency: string | undefined,
  initialFromCurrency: string | undefined,
  resolvedOfficial: string,
  activeSpecs: CurrencySpec[]
) {
  if (initialToCurrency) return initialToCurrency.toUpperCase();
  const alt = activeSpecs.find((s) => s.code !== (initialFromCurrency || resolvedOfficial));
  return alt?.code || (resolvedOfficial === "USD" ? "SAR" : "USD");
}

export function resolveEffectiveCodes(
  fromCode: string,
  toCode: string,
  activeSpecs: CurrencySpec[]
) {
  const effectiveFrom = activeSpecs.some((s) => s.code === fromCode)
    ? fromCode
    : activeSpecs[0]?.code || "SAR";
  const effectiveTo = activeSpecs.some((s) => s.code === toCode)
    ? toCode
    : activeSpecs.find((s) => s.code !== effectiveFrom)?.code || effectiveFrom;
  return { effectiveFrom, effectiveTo };
}
