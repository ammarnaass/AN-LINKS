export interface OrderBumpConfig {
  isOrderBumpActive: boolean;
  orderBumpProductId: string | null;
  bumpPrice: number | null;
  bumpHeadline: string | null;
  bumpDescription: string | null;
  bumpProductTitle?: string | null;
}

export interface CheckoutWithBumpInput {
  productId: string;
  buyerEmail: string;
  gatewayCode?: string;
  includeOrderBump?: boolean;
}

export interface OrderItemEntitlement {
  orderId: string;
  productId: string;
  productTitle: string;
  isOrderBump: boolean;
  amount: number;
  deliveryUrl: string | null;
}
