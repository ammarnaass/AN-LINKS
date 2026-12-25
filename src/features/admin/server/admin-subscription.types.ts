export class AdminSubscriptionError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.name = "AdminSubscriptionError";
    this.status = status;
  }
}

export interface RawSubRow {
  planId: string;
  status: string;
  billingCycle: string;
  currency: string;
  amountPaid: number;
  currentPeriodEnd: Date;
  cancelAtPeriodEnd: boolean;
  gatewayCode: string;
  gatewaySubscriptionId: string | null;
  plan: { id: string; slug: string; nameAr: string; nameEn: string; sortOrder: number };
}

export interface RawGrantRow {
  id: string;
  planId: string;
  status: string;
  billingCycle: string;
  expiresAt: Date | null;
  reason: string;
  plan: { id: string; slug: string; nameAr: string; nameEn: string; sortOrder: number };
}
