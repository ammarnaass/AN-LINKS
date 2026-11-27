export interface FlashSaleConfig {
  flashSalePrice?: number | null;
  flashSaleEndsAt?: string | null;
  stockLimit?: number | null;
  remainingStock?: number | null;
  isScarcityActive?: boolean;
}

export interface CountdownTimeRemaining {
  totalSeconds: number;
  hours: number;
  minutes: number;
  seconds: number;
  isExpired: boolean;
}

export interface GeoCurrencyRate {
  code: string;
  nameAr: string;
  symbol: string;
  sarRate: number; // 1 SAR = X target currency
}

export interface ConvertedPriceResult {
  originalPrice: number;
  originalCurrency: string;
  convertedPrice: number;
  targetCurrency: string;
  formattedText: string;
  isEstimated: boolean;
}
