export interface CreatorAffiliateProgramDTO {
  id: string;
  userId: string;
  isEnabled: boolean;
  defaultCommissionRate: number;
  cookieDurationDays: number;
  allowSelfReferrals: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AffiliateLinkDTO {
  id: string;
  programId: string;
  affiliateUserId: string;
  affiliateCode: string;
  targetType: "BIO" | "PRODUCT" | "SERVICE";
  targetId?: string | null;
  customRate?: number | null;
  clicksCount: number;
  conversionsCount: number;
  totalEarnedSar: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  referralUrl: string;
}

export interface CreateAffiliateLinkInput {
  affiliateUserId: string;
  creatorUsername: string;
  affiliateCode: string;
  targetType?: "BIO" | "PRODUCT" | "SERVICE";
  targetId?: string;
  customRate?: number;
}

export interface AffiliateConversionDTO {
  id: string;
  linkId: string;
  orderId?: string | null;
  bookingId?: string | null;
  grossAmount: number;
  commissionRate: number;
  commissionAmount: number;
  currency: string;
  status: "APPROVED" | "CLEARED" | "PAID_OUT" | "REJECTED";
  createdAt: string;
}

export interface AttributionCookiePayload {
  code: string;
  timestamp: number;
}
