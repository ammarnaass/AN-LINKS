import type {
  FinancialOverviewStats,
  AdminGatewayDetails,
  UpdateGatewayInput,
  AdminSubscriptionPlanItem,
  UpsertPlanInput,
  AdminPlanQuotaConfig,
  AdminTransactionsQuery,
  AdminTransactionsResult,
  AdminSubscribersQuery,
  AdminSubscribersResult,
  AdminGrantSubscriptionPayload,
  AdminManualPaymentPayload,
  AdminPatchSubscriptionPayload,
  AdminUserSubscriptionSummary,
} from "../types/admin.types";
import { adminFinancialsRequest } from "./admin-financials-catalog.client";

export {
  fetchAdminCurrencies,
  updateAdminCurrency,
  createAdminCurrency,
  syncLiveExchangeRates,
  fetchAdminCoupons,
  createAdminCoupon,
  toggleAdminCoupon,
  deleteAdminCoupon,
} from "./admin-financials-catalog.client";

/** Fetch financial overview statistics. */
export async function fetchFinancialOverview(): Promise<FinancialOverviewStats> {
  return adminFinancialsRequest<FinancialOverviewStats>("/api/admin/financials/overview", {
    method: "GET",
  });
}

/** Fetch all configured payment gateways. */
export async function fetchAdminGateways(): Promise<AdminGatewayDetails[]> {
  return adminFinancialsRequest<AdminGatewayDetails[]>("/api/admin/financials/gateways", {
    method: "GET",
  });
}

/** Update or toggle a payment gateway. */
export async function updateAdminGateway(input: UpdateGatewayInput): Promise<AdminGatewayDetails> {
  return adminFinancialsRequest<AdminGatewayDetails>("/api/admin/financials/gateways", {
    method: "PUT",
    body: JSON.stringify(input),
  });
}

/** Fetch all subscription plans with multi-currency pricing and quotas. */
export async function fetchAdminPlans(): Promise<AdminSubscriptionPlanItem[]> {
  return adminFinancialsRequest<AdminSubscriptionPlanItem[]>("/api/admin/financials/plans", {
    method: "GET",
  });
}

/** Create or update a subscription plan. */
export async function upsertAdminPlan(input: UpsertPlanInput): Promise<AdminSubscriptionPlanItem> {
  if (input.id) {
    return adminFinancialsRequest<AdminSubscriptionPlanItem>(
      `/api/admin/financials/plans/${encodeURIComponent(input.id)}`,
      { method: "PUT", body: JSON.stringify(input) }
    );
  }
  return adminFinancialsRequest<AdminSubscriptionPlanItem>("/api/admin/financials/plans", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

/** Delete or deactivate a subscription plan. */
export async function deleteAdminPlan(
  id: string
): Promise<{ success: boolean; deactivated?: boolean; message?: string }> {
  return adminFinancialsRequest<{ success: boolean; deactivated?: boolean; message?: string }>(
    `/api/admin/financials/plans/${encodeURIComponent(id)}`,
    { method: "DELETE" }
  );
}

/** Update plan quota limits and feature toggles. */
export async function updateAdminPlanQuotas(
  planId: string,
  quotas: Partial<AdminPlanQuotaConfig>
): Promise<AdminPlanQuotaConfig> {
  return adminFinancialsRequest<AdminPlanQuotaConfig>("/api/admin/financials/quotas", {
    method: "PUT",
    body: JSON.stringify({ planId, ...quotas }),
  });
}

/** Fetch paginated subscribers and active grants directory. */
export async function fetchAdminSubscribers(
  query: AdminSubscribersQuery = {}
): Promise<AdminSubscribersResult> {
  const params = new URLSearchParams();
  if (query.search) params.set("search", query.search);
  if (query.planSlug) params.set("planSlug", query.planSlug);
  if (query.status) params.set("status", query.status);
  if (query.source) params.set("source", query.source);
  if (query.page !== undefined) params.set("page", String(query.page));
  if (query.pageSize !== undefined) params.set("pageSize", String(query.pageSize));
  const qs = params.toString();
  return adminFinancialsRequest<AdminSubscribersResult>(
    qs ? `/api/admin/subscriptions/subscribers?${qs}` : "/api/admin/subscriptions/subscribers",
    { method: "GET" }
  );
}

/** Grant a free admin subscription or record a paid manual external payment invoice. */
export async function assignOrPayUserSubscription(
  userId: string,
  payload: AdminGrantSubscriptionPayload | AdminManualPaymentPayload
): Promise<AdminUserSubscriptionSummary> {
  return adminFinancialsRequest<AdminUserSubscriptionSummary>(
    `/api/admin/users/${encodeURIComponent(userId)}/subscription`,
    { method: "POST", body: JSON.stringify(payload) }
  );
}

/** Extend, schedule cancellation, or revoke/cancel a user's active subscription or grant. */
export async function patchUserSubscription(
  userId: string,
  payload: AdminPatchSubscriptionPayload
): Promise<AdminUserSubscriptionSummary> {
  return adminFinancialsRequest<AdminUserSubscriptionSummary>(
    `/api/admin/users/${encodeURIComponent(userId)}/subscription`,
    { method: "PATCH", body: JSON.stringify(payload) }
  );
}

/** Fetch paginated admin transactions and invoices. */
export async function fetchAdminTransactions(
  query?: AdminTransactionsQuery
): Promise<AdminTransactionsResult> {
  const params = new URLSearchParams();
  if (query?.page !== undefined) params.set("page", String(query.page));
  if (query?.limit !== undefined) params.set("limit", String(query.limit));
  if (query?.status) params.set("status", query.status);
  if (query?.gateway) params.set("gateway", query.gateway);
  if (query?.search) params.set("search", query.search);

  const qs = params.toString();
  const url = qs ? `/api/admin/financials/transactions?${qs}` : "/api/admin/financials/transactions";
  return adminFinancialsRequest<AdminTransactionsResult>(url, { method: "GET" });
}
