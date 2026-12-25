import type { CurrencySpec } from "@/shared/lib/money";
import { formatMoney, formatRatePreview } from "@/shared/lib/money";
import type { ConverterCopy } from "./currency-converter.types";

interface ConverterReadoutInput {
  convertedAmount: number;
  effectiveFrom: string;
  effectiveTo: string;
  activeSpecs: CurrencySpec[];
  toSpec: CurrencySpec | undefined;
  locale: string;
  copy: ConverterCopy;
}

export function buildConverterReadout({
  convertedAmount,
  effectiveFrom,
  effectiveTo,
  activeSpecs,
  toSpec,
  locale,
  copy,
}: ConverterReadoutInput) {
  const formattedResult = formatMoney(convertedAmount, toSpec || effectiveTo, locale);
  const previewRate = formatRatePreview(effectiveFrom, effectiveTo, activeSpecs, undefined, locale);
  const srcLabel =
    toSpec?.fxRateSource === "AUTO"
      ? copy.sourceAuto
      : toSpec?.fxRateSource === "MANUAL"
        ? copy.sourceManual
        : copy.sourceSeed;

  return { formattedResult, previewRate, srcLabel };
}
