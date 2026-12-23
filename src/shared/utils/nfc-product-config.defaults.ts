import type { NfcProductConfig } from "../types/nfc-product-config.types";

export const DEFAULT_NFC_PRODUCT_CONFIG: NfcProductConfig = {
  isOrderingEnabled: true,
  titleAr: "طلب بطاقة NFC الفيزيائية الفاخرة",
  titleEn: "Order Premium Physical NFC Card",
  titleFr: "Commander la carte NFC physique Premium",
  subtitleAr: "تصلك البطاقة مطبوعة وفق تصميمك الحالي ومبرمجة برابط ملفك الشخصي",
  subtitleEn: "Printed with your current design and programmed with your profile link",
  subtitleFr: "Imprimée selon votre design actuel et programmée avec votre lien de profil",
  referenceCurrency: "SAR",
  baseCardPrice: 99,
  minQuantity: 1,
  maxQuantity: 50,
  allowedShapes: ["rounded", "pill", "sharp"],
  allowedOrientations: ["horizontal", "vertical"],
  materials: [
    { key: "matte_black", isEnabled: true, surcharge: 0, labelAr: "أسود مطفي (Matte)", labelEn: "Matte Black", labelFr: "Noir mat" },
    { key: "pearl_minimal", isEnabled: true, surcharge: 15, labelAr: "أبيض لؤلؤي (Pearl)", labelEn: "Pearl Minimal", labelFr: "Perle minimal" },
    { key: "brushed_metal", isEnabled: true, surcharge: 35, labelAr: "معدني مصقول (Metal)", labelEn: "Brushed Metal", labelFr: "Métal brossé" },
    { key: "emerald_glass", isEnabled: true, surcharge: 45, labelAr: "زجاج زمردي (Emerald)", labelEn: "Emerald Glass", labelFr: "Verre émeraude" },
    { key: "royal_gold", isEnabled: true, surcharge: 60, labelAr: "ذهبي ملكي (Gold)", labelEn: "Royal Gold", labelFr: "Or royal" },
    { key: "custom", isEnabled: true, surcharge: 25, labelAr: "تخصيص حر (Custom)", labelEn: "Custom Surface", labelFr: "Surface personnalisée" },
  ],
  bulkTiers: [
    { minQuantity: 5, discountPercent: 10 },
    { minQuantity: 10, discountPercent: 20 },
  ],
  carriers: [
    { code: "SMSA", isEnabled: true, nameAr: "سمسا إكسبريس (SMSA)", nameEn: "SMSA Express", nameFr: "SMSA Express", cost: 28, estimatedDaysAr: "2-3 أيام عمل", estimatedDaysEn: "2-3 business days", estimatedDaysFr: "2-3 jours ouvrés", trackingBaseUrl: "" },
    { code: "ARAMEX", isEnabled: true, nameAr: "أرامكس (Aramex)", nameEn: "Aramex Priority", nameFr: "Aramex Prioritaire", cost: 32, estimatedDaysAr: "1-2 يوم عمل", estimatedDaysEn: "1-2 business days", estimatedDaysFr: "1-2 jours ouvrés", trackingBaseUrl: "" },
    { code: "SPL", isEnabled: true, nameAr: "سبل - البريد السعودي (SPL)", nameEn: "Saudi Post (SPL)", nameFr: "Poste Saoudienne (SPL)", cost: 18, estimatedDaysAr: "3-5 أيام عمل", estimatedDaysEn: "3-5 business days", estimatedDaysFr: "3-5 jours ouvrés", trackingBaseUrl: "" },
  ],
  countries: [
    { code: "SA", isEnabled: true, labelAr: "المملكة العربية السعودية", labelEn: "Saudi Arabia", labelFr: "Arabie saoudite", shippingMultiplier: 1 },
    { code: "AE", isEnabled: true, labelAr: "الإمارات العربية المتحدة", labelEn: "United Arab Emirates", labelFr: "Émirats arabes unis", shippingMultiplier: 1.65 },
    { code: "KW", isEnabled: true, labelAr: "دولة الكويت", labelEn: "Kuwait", labelFr: "Koweït", shippingMultiplier: 1.65 },
    { code: "BH", isEnabled: true, labelAr: "مملكة البحرين", labelEn: "Bahrain", labelFr: "Bahreïn", shippingMultiplier: 1.65 },
    { code: "QA", isEnabled: true, labelAr: "دولة قطر", labelEn: "Qatar", labelFr: "Qatar", shippingMultiplier: 1.65 },
    { code: "OM", isEnabled: true, labelAr: "سلطنة عُمان", labelEn: "Oman", labelFr: "Oman", shippingMultiplier: 1.65 },
  ],
};
