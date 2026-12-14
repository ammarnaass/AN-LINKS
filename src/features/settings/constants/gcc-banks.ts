export interface GccCountrySpec {
  code: "SA" | "AE" | "KW" | "QA" | "BH" | "OM";
  nameAr: string;
  length: number;
  pattern: RegExp;
}

export const GCC_IBAN_SPECS: Record<string, GccCountrySpec> = {
  SA: { code: "SA", nameAr: "المملكة العربية السعودية", length: 24, pattern: /^SA\d{22}$/ },
  AE: { code: "AE", nameAr: "الإمارات العربية المتحدة", length: 23, pattern: /^AE\d{21}$/ },
  KW: { code: "KW", nameAr: "دولة الكويت", length: 30, pattern: /^KW\d{2}[A-Z0-9]{26}$/ },
  QA: { code: "QA", nameAr: "دولة قطر", length: 29, pattern: /^QA\d{2}[A-Z0-9]{25}$/ },
  BH: { code: "BH", nameAr: "مملكة البحرين", length: 22, pattern: /^BH\d{2}[A-Z]{4}[A-Z0-9]{14}$/ },
  OM: { code: "OM", nameAr: "سلطنة عُمان", length: 23, pattern: /^OM\d{2}[A-Z0-9]{19}$/ },
};
