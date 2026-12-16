export interface ParsedBioCheckoutInput {
  productId: string;
  buyerEmail: string;
  buyerPhone: string | null;
  utmSource: string | null;
  utmMedium: string | null;
  utmCampaign: string | null;
  gatewayCodeInput: string;
  couponCode: string;
  includeOrderBump: boolean;
  displayCurrency?: string | null;
}
