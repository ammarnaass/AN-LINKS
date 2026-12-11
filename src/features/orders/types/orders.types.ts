export interface CreatorOrderRowDTO {
  id: string;
  productId: string;
  productTitle: string;
  productType: string;
  buyerEmail: string;
  amount: number;
  currency: string;
  status: string;
  gatewayCode: string | null;
  isSandbox: boolean;
  creatorNetAmount: number;
  isOrderBump: boolean;
  affiliateCode: string | null;
  createdAt: string;
}

export interface CurrencyRevenueBucket {
  currency: string;
  gross: number;
  net: number;
  count: number;
}

export interface CreatorOrdersStatsDTO {
  totalOrders: number;
  paidLiveOrders: number;
  grossRevenue: number;
  netRevenue: number;
  averageOrderValue: number;
  bumpOrdersCount: number;
  primaryCurrency?: string;
  currencyTotals?: CurrencyRevenueBucket[];
}

export interface BuyerLibraryOrderItem {
  orderId: string;
  productId: string;
  productTitle: string;
  productType: string;
  amount: number;
  currency: string;
  createdAt: string;
  downloadUrl: string | null;
  receiptUrl: string;
}
