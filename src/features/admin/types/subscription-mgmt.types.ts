export interface AdminUserSubscriptionSummary {
  planId: string;
  planSlug: string;
  planNameAr: string;
  planNameEn: string;
  effectiveSource: "ADMIN_GRANT" | "GATEWAY" | "MANUAL_ADMIN" | "FREE";
  status: string;
  billingCycle: string;
  currency: string;
  amountPaid: number;
  currentPeriodEnd: string | null;
  cancelAtPeriodEnd: boolean;
  gatewayCode?: string | null;
  gatewaySubscriptionId?: string | null;
  grantId?: string | null;
  grantReason?: string | null;
  grantPlanSlug?: string | null;
  grantExpiresAt?: string | null;
  hasGatewaySubscription?: boolean;
  gatewayPlanSlug?: string | null;
  gatewayPeriodEnd?: string | null;
}

export interface AdminUserSubscriptionItem {
  userId: string;
  username: string;
  email: string;
  displayName: string;
  role: string;
  isSuspended: boolean;
  subscription: AdminUserSubscriptionSummary;
}

export interface AdminSubscribersQuery {
  search?: string;
  planSlug?: string;
  status?: string;
  source?: string;
  page?: number;
  pageSize?: number;
}

export interface AdminSubscribersResult {
  items: AdminUserSubscriptionItem[];
  page: number;
  pageSize: number;
  totalCount: number;
  totalPages: number;
}

export interface AdminGrantSubscriptionPayload {
  action: "GRANT";
  planSlug: string;
  billingCycle: "MONTHLY" | "YEARLY" | "LIFETIME" | "CUSTOM";
  expiresAt?: string | null;
  durationDays?: number;
  reason: string;
}

export interface AdminManualPaymentPayload {
  action: "MANUAL_PAYMENT";
  planSlug: string;
  billingCycle: "MONTHLY" | "YEARLY" | "LIFETIME";
  currency: string;
  amountPaid: number;
  paymentReference: string;
  idempotencyKey: string;
  expiresAt?: string | null;
  notes?: string;
}

export interface AdminPatchSubscriptionPayload {
  action: "EXTEND" | "TOGGLE_CANCEL_AT_PERIOD_END" | "REVOKE_GRANT" | "CANCEL_IMMEDIATE";
  extendDays?: number;
  expiresAt?: string | null;
  cancelAtPeriodEnd?: boolean;
  reason?: string;
}
