import { CurrencySpec, PublicCurrencyDTO, currencyDecimals } from "@/shared/lib/money";

export type ConverterCurrencyOption = PublicCurrencyDTO | {
  code: string;
  nameAr: string;
  nameEn?: string | null;
  symbol: string;
  symbolEn?: string | null;
  decimals?: number;
  exchangeRateToUSD?: number;
  rate?: number;
  isBaseCurrency?: boolean;
  isBase?: boolean;
  isActive?: boolean;
  isRateLocked?: boolean;
  fxRateSource?: string;
  fxRateUpdatedAt?: string | null;
};

export const CONVERTER_LABELS = {
  ar: {
    title: "محوّل العملات التفاعلي",
    subtitle: "تحويل فوري وفق أسعار الصرف الرسمية المعتمدة في المنصة",
    amountLabel: "المبلغ",
    fromLabel: "من العملة",
    toLabel: "إلى العملة",
    swapAria: "عكس العملتين",
    resultLabel: "القيمة التقديرية المحوّلة",
    officialTag: "العملة الرسمية",
    disclaimer: "الأرقام المعروضة إرشادية لأغراض المعاينة فقط وتُثبّت القيمة النهائية عند إتمام الفاتورة أو الحوالة.",
    sourceAuto: "تحديث حي",
    sourceManual: "تعديل إداري",
    sourceSeed: "مرجع تأسيسي",
  },
  en: {
    title: "Interactive Currency Converter",
    subtitle: "Instant conversion backed by the platform's configured exchange rates",
    amountLabel: "Amount",
    fromLabel: "From",
    toLabel: "To",
    swapAria: "Swap currencies",
    resultLabel: "Converted Estimate",
    officialTag: "Official Base",
    disclaimer: "Converted totals are indicative estimates only; final settlement locks at checkout or payout approval.",
    sourceAuto: "Live Sync",
    sourceManual: "Admin Rate",
    sourceSeed: "Baseline",
  },
  fr: {
    title: "Convertisseur de Devises",
    subtitle: "Conversion instantanée selon les taux officiels de la plateforme",
    amountLabel: "Montant",
    fromLabel: "De",
    toLabel: "Vers",
    swapAria: "Inverser les devises",
    resultLabel: "Estimation convertie",
    officialTag: "Devise officielle",
    disclaimer: "Les montants convertis sont indicatifs ; le règlement final est figé lors du paiement ou du virement.",
    sourceAuto: "Sync en direct",
    sourceManual: "Taux admin",
    sourceSeed: "Référence",
  },
} as const;

export function toConverterSpec(item: ConverterCurrencyOption, fallbackOfficial: string): CurrencySpec {
  const code = item.code.toUpperCase();
  const rawRate = "exchangeRateToUSD" in item && typeof item.exchangeRateToUSD === "number"
    ? item.exchangeRateToUSD
    : "rate" in item && typeof item.rate === "number"
      ? item.rate
      : 1;
  const isBase = "isBaseCurrency" in item
    ? Boolean(item.isBaseCurrency)
    : "isBase" in item
      ? Boolean(item.isBase)
      : code === fallbackOfficial;

  return {
    code,
    nameAr: item.nameAr,
    nameEn: item.nameEn ?? code,
    symbol: item.symbol,
    symbolEn: item.symbolEn ?? (code === "SAR" ? "SAR" : item.symbol),
    decimals: currencyDecimals(code, item.decimals),
    exchangeRateToUSD: rawRate > 0 ? rawRate : 1,
    isBaseCurrency: isBase,
    isActive: "isActive" in item ? item.isActive !== false : true,
    isRateLocked: Boolean(item.isRateLocked),
    fxRateSource: item.fxRateSource || "SEED",
    fxRateUpdatedAt: item.fxRateUpdatedAt ?? null,
  };
}
