export interface PayoutProfileDTO {
  id?: string;
  bankName: string;
  bankCode: string;
  iban: string;
  beneficiaryName: string;
  isVerified: boolean;
}

export interface PayoutBalanceDTO {
  grossSales?: number;
  storeNetEarnings?: number;
  affiliateEarnings?: number;
  refundClawbacks?: number;
  totalEarnings: number;
  commissionRate?: number;
  totalWithdrawn: number;
  pendingWithdrawal: number;
  availableBalance: number;
  currency: string;
  baseCurrency?: string;
  minWithdrawal: number;
}

export interface PayoutRequestDTO {
  id: string;
  amount: number;
  currency: string;
  status: string;
  requestedAt: string;
  processedAt?: string | null;
}

export interface AffiliateSummaryDTO {
  referralCode: string;
  referralLink: string;
  totalReferrals: number;
  escrowBalance: number;
  clearedBalance: number;
  paidBalance: number;
  commissionRate: number;
}

export interface PlanDTO {
  id: string;
  slug: string;
  nameAr: string;
  nameEn: string;
  badgeAr?: string | null;
}

export interface QuotasDTO {
  links: { used: number; max: number };
  socials: { used: number; max: number };
  customDomain: boolean;
  advancedThemes: boolean;
  removeBranding: boolean;
  detailedAnalytics: boolean;
}

export interface SubscriptionDTO {
  isSubscribed: boolean;
  plan: PlanDTO;
  status: string;
  billingCycle: string;
  currency: string;
  amountPaid: number;
  currentPeriodEnd: string | null;
  cancelAtPeriodEnd: boolean;
  quotas: QuotasDTO;
}

export interface InvoiceDTO {
  id: string;
  invoiceNumber: string;
  amountTotal: number;
  amountSubtotal: number;
  vatRate?: number;
  taxAmount: number;
  discountAmount: number;
  zatcaQr?: string | null;
  currency: string;
  status: string;
  createdAt: string;
  gatewayCode: string;
}
