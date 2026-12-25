import type { ConverterCurrencyOption } from "./currency-converter.helper";

export interface CurrencyConverterWidgetProps {
  currencies: ConverterCurrencyOption[];
  officialCurrency?: string;
  initialFromCurrency?: string;
  initialToCurrency?: string;
  initialAmount?: number;
  compact?: boolean;
  className?: string;
}

export interface ConverterCopy {
  title: string;
  subtitle: string;
  amountLabel: string;
  fromLabel: string;
  toLabel: string;
  swapAria: string;
  resultLabel: string;
  officialTag: string;
  disclaimer: string;
  sourceAuto: string;
  sourceManual: string;
  sourceSeed: string;
}
